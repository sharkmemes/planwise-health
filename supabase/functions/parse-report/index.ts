import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface ParsedReport {
  patient_details: {
    age?: number;
    weight_kg?: number;
    height_cm?: number;
    bmi?: number;
    conditions?: string[];
  };
  calorie_target: number | null;
  macros: {
    protein_g: number | null;
    carbs_g: number | null;
    fat_g: number | null;
    fiber_g: number | null;
  };
  meal_plan: {
    day: string;
    meals: {
      type: string; // "breakfast" | "lunch" | "dinner" | "snack"
      time: string;
      items: string[];
      calories?: number;
    }[];
  }[];
  exercise_plan: {
    activity: string;
    frequency: string;
    duration: string;
  }[];
  recommendations: string[];
  water_intake_liters: number | null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { report_id } = await req.json();
    if (!report_id) {
      return new Response(JSON.stringify({ error: "report_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Missing env vars:", { hasUrl: !!supabaseUrl, hasKey: !!serviceRoleKey });
      return new Response(JSON.stringify({ error: "Server configuration error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Verify caller is the nutritionist who owns this report
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    if (!anonKey) {
      return new Response(JSON.stringify({ error: "Missing anon key" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch the report
    const { data: report, error: reportErr } = await supabase
      .from("patient_reports")
      .select("*")
      .eq("id", report_id)
      .eq("nutritionist_id", user.id)
      .single();

    if (reportErr || !report) {
      return new Response(JSON.stringify({ error: "Report not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Download the PDF from storage
    const filePath = report.file_url.split("/reports/")[1];
    if (!filePath) {
      return new Response(JSON.stringify({ error: "Invalid file URL" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: fileData, error: dlErr } = await supabase.storage
      .from("reports")
      .download(filePath);

    if (dlErr || !fileData) {
      return new Response(JSON.stringify({ error: "Failed to download PDF: " + dlErr?.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Convert PDF to base64
    // Convert PDF to base64 (chunk to avoid stack overflow)
    const uint8 = new Uint8Array(await fileData.arrayBuffer());
    let binary = "";
    const chunkSize = 8192;
    for (let i = 0; i < uint8.length; i += chunkSize) {
      binary += String.fromCharCode(...uint8.subarray(i, i + chunkSize));
    }
    const base64 = btoa(binary);

    // Call Gemini via Lovable AI proxy to extract structured data
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) {
      return new Response(JSON.stringify({ error: "AI service not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const extractionPrompt = `You are a clinical nutrition report parser. Analyze this PDF document and extract ALL structured data into the following JSON format. Be thorough and extract every detail.

Return ONLY valid JSON (no markdown, no code fences):

{
  "patient_details": {
    "age": <number or null>,
    "weight_kg": <number or null>,
    "height_cm": <number or null>,
    "bmi": <number or null>,
    "conditions": ["list of medical conditions/diagnoses"]
  },
  "calorie_target": <daily calories as number or null>,
  "macros": {
    "protein_g": <number or null>,
    "carbs_g": <number or null>,
    "fat_g": <number or null>,
    "fiber_g": <number or null>
  },
  "meal_plan": [
    {
      "day": "Monday",
      "meals": [
        {
          "type": "breakfast",
          "time": "8:00 AM",
          "items": ["food item 1", "food item 2"],
          "calories": <number or null>
        }
      ]
    }
  ],
  "exercise_plan": [
    {
      "activity": "Walking",
      "frequency": "Daily",
      "duration": "30 minutes"
    }
  ],
  "recommendations": ["list of behavioral/lifestyle recommendations"],
  "water_intake_liters": <number or null>
}

Rules:
- Extract meal plans for ALL days mentioned
- Include ALL food items mentioned per meal
- Extract exercise routines if present
- Extract ALL lifestyle/behavioral recommendations
- Use null for missing numeric values, empty arrays for missing lists
- Meal types should be: breakfast, morning_snack, lunch, afternoon_snack, dinner, evening_snack
- Times should be in "H:MM AM/PM" format`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableApiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: extractionPrompt },
              {
                type: "image_url",
                image_url: { url: `data:application/pdf;base64,${base64}` },
              },
            ],
          },
        ],
        temperature: 0.1,
      }),
    });

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error("AI API error:", errText);
      return new Response(JSON.stringify({ error: "AI processing failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiResult = await aiResponse.json();
    const rawContent = aiResult.choices?.[0]?.message?.content || "";

    // Parse the JSON from AI response (strip code fences if present)
    let parsed: ParsedReport;
    try {
      const cleanJson = rawContent.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
      parsed = JSON.parse(cleanJson);
    } catch (parseErr) {
      console.error("Failed to parse AI response:", rawContent);
      return new Response(
        JSON.stringify({ error: "Failed to parse extraction results", raw: rawContent }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Save parsed data to the report
    const { error: updateErr } = await supabase
      .from("patient_reports")
      .update({
        parsed_data: parsed as any,
        status: "active",
        updated_at: new Date().toISOString(),
      })
      .eq("id", report_id);

    if (updateErr) {
      return new Response(JSON.stringify({ error: "Failed to save: " + updateErr.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, parsed_data: parsed }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Unexpected error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

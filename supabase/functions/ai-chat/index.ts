const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { question, parsed_data } = await req.json();
    if (!question || !parsed_data) {
      return new Response(
        JSON.stringify({ answer: "I need your nutrition plan to answer questions. Please wait for your nutritionist to upload it." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) {
      return new Response(JSON.stringify({ answer: "AI service unavailable." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const systemPrompt = `You are a personal nutrition AI assistant. You ONLY answer questions based on the patient's nutrition report data provided below. Be warm, helpful, and specific. Reference exact foods, times, and numbers from the plan. If the question is outside the report scope, say so politely.

PATIENT REPORT DATA:
${JSON.stringify(parsed_data, null, 2)}

Rules:
- Always reference specific data from the report
- Mention meal times, food items, calorie/macro targets
- If asked "what should I eat", reference the specific meal for the current time of day
- If asked about restrictions/conditions, reference patient_details.conditions
- Keep answers concise (2-4 sentences) unless detail is requested
- End with a brief encouraging note when appropriate`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableApiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: question },
        ],
        temperature: 0.3,
        max_tokens: 500,
      }),
    });

    if (!aiResponse.ok) {
      console.error("AI error:", await aiResponse.text());
      return new Response(
        JSON.stringify({ answer: "I'm having trouble right now. Please try again in a moment." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const result = await aiResponse.json();
    const answer = result.choices?.[0]?.message?.content || "I couldn't generate a response.";

    return new Response(
      JSON.stringify({ answer, source: "Your Nutrition Report" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Error:", err);
    return new Response(
      JSON.stringify({ answer: "Something went wrong. Please try again." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

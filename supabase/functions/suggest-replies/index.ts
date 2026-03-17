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
    const { client_message, conversation_history, patient_report } = await req.json();

    if (!client_message) {
      return new Response(
        JSON.stringify({ suggestions: ["I'll look into that for you.", "Could you tell me more about what you're experiencing?", "Let me review your plan and get back to you."] }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) {
      return new Response(JSON.stringify({ error: "AI service unavailable." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const reportContext = patient_report
      ? `\n\nPATIENT'S NUTRITION REPORT:\n${JSON.stringify(patient_report, null, 2)}`
      : "";

    const recentHistory = (conversation_history || []).slice(-6).map((m: any) =>
      `${m.sender === "client" ? "Patient" : "Doctor"}: ${m.content}`
    ).join("\n");

    const systemPrompt = `You are an AI assistant helping a nutritionist/doctor craft quick, professional responses to patient messages. Generate exactly 3 suggested replies that the doctor can choose from or edit.

Rules:
- Each suggestion should be 1-3 sentences, professional but warm
- Reference specific data from the patient's report when relevant (meal plans, calorie targets, conditions)
- First suggestion: Direct helpful answer grounded in the patient's plan
- Second suggestion: A follow-up question to better understand the patient's concern
- Third suggestion: An encouraging/motivational response with actionable advice
- Keep medical advice general and always suggest consulting in-person for serious concerns
${reportContext}

RECENT CONVERSATION:
${recentHistory}

Return ONLY a JSON array of exactly 3 strings. No markdown, no explanation.`;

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
          { role: "user", content: `Patient's latest message: "${client_message}"` },
        ],
        temperature: 0.7,
        max_tokens: 500,
      }),
    });

    if (!aiResponse.ok) {
      console.error("AI error:", await aiResponse.text());
      return new Response(
        JSON.stringify({ suggestions: ["I'll review this and get back to you shortly.", "Could you provide more details?", "That's a great question — let me check your plan."] }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const result = await aiResponse.json();
    let content = result.choices?.[0]?.message?.content || "[]";
    
    // Clean markdown code fences if present
    content = content.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();

    let suggestions: string[];
    try {
      suggestions = JSON.parse(content);
      if (!Array.isArray(suggestions)) throw new Error("Not array");
      suggestions = suggestions.slice(0, 3).map((s: any) => String(s));
    } catch {
      suggestions = [
        "I'll review this and get back to you shortly.",
        "Could you provide more details about what you're experiencing?",
        "That's a great question — let me check your nutrition plan.",
      ];
    }

    return new Response(
      JSON.stringify({ suggestions }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Error:", err);
    return new Response(
      JSON.stringify({ suggestions: ["I'll get back to you on this.", "Can you tell me more?", "Let me review your file."] }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

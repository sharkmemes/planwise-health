
-- Daily progress logs for clients
CREATE TABLE public.daily_logs (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    log_date DATE NOT NULL DEFAULT CURRENT_DATE,
    weight_kg NUMERIC(5,2),
    water_glasses INTEGER DEFAULT 0,
    exercise_minutes INTEGER DEFAULT 0,
    exercise_notes TEXT,
    calories_consumed INTEGER DEFAULT 0,
    mood TEXT CHECK (mood IN ('great', 'good', 'okay', 'low', 'bad')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (user_id, log_date)
);

ALTER TABLE public.daily_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own logs"
ON public.daily_logs FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own logs"
ON public.daily_logs FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own logs"
ON public.daily_logs FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own logs"
ON public.daily_logs FOR DELETE
USING (auth.uid() = user_id);

-- Nutritionists can view their clients' logs
CREATE POLICY "Nutritionists can view client logs"
ON public.daily_logs FOR SELECT
USING (
    has_role(auth.uid(), 'nutritionist'::app_role) AND
    user_id IN (
        SELECT client_id FROM nutritionist_clients
        WHERE nutritionist_id = auth.uid() AND status = 'active'
    )
);

CREATE TRIGGER update_daily_logs_updated_at
BEFORE UPDATE ON public.daily_logs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

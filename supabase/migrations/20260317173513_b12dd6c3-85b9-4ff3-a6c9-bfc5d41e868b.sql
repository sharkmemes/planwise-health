
-- Fix overly permissive INSERT on notifications - restrict to authenticated users inserting for valid targets
DROP POLICY "System can insert notifications" ON public.notifications;

CREATE POLICY "Authenticated users can insert notifications"
  ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (
    has_role(auth.uid(), 'nutritionist') OR has_role(auth.uid(), 'admin') OR auth.uid() = user_id
  );

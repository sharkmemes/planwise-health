-- Allow clients to view profiles of their assigned nutritionists
CREATE POLICY "Clients can view assigned nutritionist profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.nutritionist_clients nc
    WHERE nc.client_id = auth.uid()
      AND nc.nutritionist_id = profiles.user_id
      AND nc.status = 'active'
  )
);

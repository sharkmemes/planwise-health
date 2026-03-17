CREATE POLICY "Nutritionists can view client roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'nutritionist'::app_role)
  AND role = 'client'::app_role
);
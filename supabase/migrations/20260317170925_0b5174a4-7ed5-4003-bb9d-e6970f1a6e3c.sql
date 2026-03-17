
-- Drop the restrictive policy that only allows viewing client profiles
DROP POLICY IF EXISTS "Nutritionists can view all patient profiles" ON public.profiles;

-- Allow nutritionists to view ALL profiles (needed for doctor tags, client names, etc.)
CREATE POLICY "Nutritionists can view all profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'nutritionist'::app_role));

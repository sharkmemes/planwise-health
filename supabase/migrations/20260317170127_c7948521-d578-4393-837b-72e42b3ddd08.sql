-- 1. All authenticated nutritionists can view the patient-doctor assignment list (summary)
DROP POLICY IF EXISTS "Nutritionists can manage own clients" ON public.nutritionist_clients;

-- Nutritionists can view ALL assignments (to see patient list + who's assigned)
CREATE POLICY "Nutritionists can view all assignments"
  ON public.nutritionist_clients FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'nutritionist'));

-- Nutritionists can only manage (insert/update/delete) their OWN assignments
CREATE POLICY "Nutritionists can manage own assignments"
  ON public.nutritionist_clients FOR ALL
  TO authenticated
  USING (nutritionist_id = auth.uid() AND public.has_role(auth.uid(), 'nutritionist'))
  WITH CHECK (nutritionist_id = auth.uid() AND public.has_role(auth.uid(), 'nutritionist'));

-- 2. Allow admins to manage assignments (insert/update/delete)
CREATE POLICY "Admins can manage all assignments"
  ON public.nutritionist_clients FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 3. All nutritionists can see basic profile info (for patient summaries)
DROP POLICY IF EXISTS "Nutritionists can view client profiles" ON public.profiles;

CREATE POLICY "Nutritionists can view all patient profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'nutritionist')
    AND public.has_role(user_id, 'client')
  );

-- 4. All nutritionists can view all patient reports (summary), 
-- but we'll enforce detail restriction in app code
DROP POLICY IF EXISTS "Nutritionists can manage own reports" ON public.patient_reports;

CREATE POLICY "Nutritionists can view all reports"
  ON public.patient_reports FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'nutritionist'));

CREATE POLICY "Nutritionists can manage assigned reports"
  ON public.patient_reports FOR INSERT
  TO authenticated
  WITH CHECK (nutritionist_id = auth.uid() AND public.has_role(auth.uid(), 'nutritionist'));

CREATE POLICY "Nutritionists can update own reports"
  ON public.patient_reports FOR UPDATE
  TO authenticated
  USING (nutritionist_id = auth.uid() AND public.has_role(auth.uid(), 'nutritionist'));

CREATE POLICY "Nutritionists can delete own reports"
  ON public.patient_reports FOR DELETE
  TO authenticated
  USING (nutritionist_id = auth.uid() AND public.has_role(auth.uid(), 'nutritionist'));

-- 5. Daily logs: all nutritionists can view logs for summary stats
DROP POLICY IF EXISTS "Nutritionists can view client logs" ON public.daily_logs;

CREATE POLICY "Nutritionists can view all client logs"
  ON public.daily_logs FOR SELECT
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'nutritionist')
    AND public.has_role(user_id, 'client')
  );


-- Allow admins to manage (update/delete) all reports
CREATE POLICY "Admins can update all reports"
  ON public.patient_reports
  FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete all reports"
  ON public.patient_reports
  FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

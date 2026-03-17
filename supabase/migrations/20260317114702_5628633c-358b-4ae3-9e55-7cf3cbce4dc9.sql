
-- Create role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'nutritionist', 'client');

-- Create user_roles table
CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Create profiles table
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    full_name TEXT,
    avatar_url TEXT,
    phone TEXT,
    specialization TEXT, -- for nutritionists
    license_number TEXT, -- for nutritionists
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Create patient_reports table (nutritionist uploads)
CREATE TABLE public.patient_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nutritionist_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    client_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    file_url TEXT NOT NULL,
    file_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'active', 'archived')),
    parsed_data JSONB,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.patient_reports ENABLE ROW LEVEL SECURITY;

-- Create nutritionist_clients relationship table
CREATE TABLE public.nutritionist_clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nutritionist_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    client_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (nutritionist_id, client_id)
);

ALTER TABLE public.nutritionist_clients ENABLE ROW LEVEL SECURITY;

-- Security definer function for role checking
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = _user_id AND role = _role
    )
$$;

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (user_id, full_name)
    VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
    
    -- Default role: client
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'client');
    
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_patient_reports_updated_at
    BEFORE UPDATE ON public.patient_reports
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- RLS Policies for user_roles
CREATE POLICY "Users can view own roles"
    ON public.user_roles FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
    ON public.user_roles FOR SELECT
    TO authenticated
    USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can manage roles"
    ON public.user_roles FOR ALL
    TO authenticated
    USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies for profiles
CREATE POLICY "Users can view own profile"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Nutritionists can view client profiles"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (
        public.has_role(auth.uid(), 'nutritionist')
        AND user_id IN (
            SELECT client_id FROM public.nutritionist_clients
            WHERE nutritionist_id = auth.uid() AND status = 'active'
        )
    );

CREATE POLICY "Admins can view all profiles"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies for patient_reports
CREATE POLICY "Nutritionists can manage own reports"
    ON public.patient_reports FOR ALL
    TO authenticated
    USING (nutritionist_id = auth.uid() AND public.has_role(auth.uid(), 'nutritionist'));

CREATE POLICY "Clients can view own reports"
    ON public.patient_reports FOR SELECT
    TO authenticated
    USING (client_id = auth.uid());

CREATE POLICY "Admins can view all reports"
    ON public.patient_reports FOR SELECT
    TO authenticated
    USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies for nutritionist_clients
CREATE POLICY "Nutritionists can manage own clients"
    ON public.nutritionist_clients FOR ALL
    TO authenticated
    USING (nutritionist_id = auth.uid() AND public.has_role(auth.uid(), 'nutritionist'));

CREATE POLICY "Clients can view own relationships"
    ON public.nutritionist_clients FOR SELECT
    TO authenticated
    USING (client_id = auth.uid());

CREATE POLICY "Admins can view all relationships"
    ON public.nutritionist_clients FOR SELECT
    TO authenticated
    USING (public.has_role(auth.uid(), 'admin'));

-- Storage bucket for reports
INSERT INTO storage.buckets (id, name, public) VALUES ('reports', 'reports', false);

CREATE POLICY "Nutritionists can upload reports"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (bucket_id = 'reports' AND public.has_role(auth.uid(), 'nutritionist'));

CREATE POLICY "Users can view own reports"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (bucket_id = 'reports');

CREATE POLICY "Nutritionists can delete own reports"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (bucket_id = 'reports' AND public.has_role(auth.uid(), 'nutritionist'));

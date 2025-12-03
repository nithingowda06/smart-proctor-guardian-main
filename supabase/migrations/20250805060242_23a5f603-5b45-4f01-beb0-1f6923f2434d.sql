-- Create exam_sessions table
CREATE TABLE public.exam_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_name TEXT NOT NULL,
  student_id TEXT NOT NULL,
  exam_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('waiting', 'active', 'paused', 'completed', 'terminated')) DEFAULT 'waiting',
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ended_at TIMESTAMP WITH TIME ZONE,
  camera_status TEXT NOT NULL CHECK (camera_status IN ('granted', 'denied', 'requesting')) DEFAULT 'requesting',
  violations_count INTEGER NOT NULL DEFAULT 0,
  duration_minutes INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create violations table
CREATE TABLE public.violations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('no_face', 'multiple_faces', 'suspicious_activity', 'tab_switch', 'camera_blocked')),
  description TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high')) DEFAULT 'medium',
  timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  screenshot_url TEXT
);

-- Create activities table
CREATE TABLE public.activities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('login', 'exam_start', 'violation', 'camera_change', 'exam_end')),
  description TEXT NOT NULL,
  timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  metadata JSONB
);

-- Create questions table for teacher-created questions
CREATE TABLE public.questions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  teacher_id UUID NOT NULL,
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL CHECK (question_type IN ('multiple_choice', 'true_false', 'short_answer', 'essay')) DEFAULT 'multiple_choice',
  options JSONB,
  correct_answer TEXT,
  points INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create exams table for teacher-created exams
CREATE TABLE public.exams (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  teacher_id UUID NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  exam_code TEXT NOT NULL UNIQUE,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  total_points INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create exam_questions junction table
CREATE TABLE public.exam_questions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  question_order INTEGER NOT NULL,
  UNIQUE(exam_id, question_id),
  UNIQUE(exam_id, question_order)
);

-- Enable Row Level Security
ALTER TABLE public.exam_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.violations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_questions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for exam_sessions
CREATE POLICY "Anyone can view exam sessions" ON public.exam_sessions FOR SELECT USING (true);
CREATE POLICY "Anyone can insert exam sessions" ON public.exam_sessions FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update exam sessions" ON public.exam_sessions FOR UPDATE USING (true);

-- Create RLS policies for violations
CREATE POLICY "Anyone can view violations" ON public.violations FOR SELECT USING (true);
CREATE POLICY "Anyone can insert violations" ON public.violations FOR INSERT WITH CHECK (true);

-- Create RLS policies for activities
CREATE POLICY "Anyone can view activities" ON public.activities FOR SELECT USING (true);
CREATE POLICY "Anyone can insert activities" ON public.activities FOR INSERT WITH CHECK (true);

-- Create RLS policies for questions
CREATE POLICY "Anyone can view questions" ON public.questions FOR SELECT USING (true);
CREATE POLICY "Anyone can manage questions" ON public.questions FOR ALL USING (true);

-- Create RLS policies for exams
CREATE POLICY "Anyone can view exams" ON public.exams FOR SELECT USING (true);
CREATE POLICY "Anyone can manage exams" ON public.exams FOR ALL USING (true);

-- Create RLS policies for exam_questions
CREATE POLICY "Anyone can view exam questions" ON public.exam_questions FOR SELECT USING (true);
CREATE POLICY "Anyone can manage exam questions" ON public.exam_questions FOR ALL USING (true);

-- Create indexes for better performance
CREATE INDEX idx_violations_session_id ON public.violations(session_id);
CREATE INDEX idx_activities_session_id ON public.activities(session_id);
CREATE INDEX idx_exam_questions_exam_id ON public.exam_questions(exam_id);
CREATE INDEX idx_exam_questions_question_id ON public.exam_questions(question_id);
CREATE INDEX idx_exams_code ON public.exams(exam_code);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_exams_updated_at
  BEFORE UPDATE ON public.exams
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
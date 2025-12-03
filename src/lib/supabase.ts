import { createClient } from '@supabase/supabase-js'

// Initialize Supabase client directly from Vite env variables
// Ensure you have .env.local with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY set
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL!,
  import.meta.env.VITE_SUPABASE_ANON_KEY!
)

export default supabase

// Database types
export interface ExamSession {
  id: string
  student_name: string
  student_id: string
  exam_name: string
  status: 'waiting' | 'active' | 'paused' | 'completed' | 'terminated' | 'stopped'
  started_at: string
  ended_at?: string
  camera_status: 'granted' | 'denied' | 'requesting'
  violations_count: number
  duration_minutes: number
  created_at: string
}

export interface Violation {
  id: string
  session_id: string
  type: 'no_face' | 'multiple_faces' | 'suspicious_activity' | 'tab_switch' | 'camera_blocked'
  description: string
  severity: 'low' | 'medium' | 'high'
  timestamp: string
  screenshot_url?: string
}

export interface Activity {
  id: string
  session_id: string
  type: 'login' | 'exam_start' | 'violation' | 'camera_change' | 'exam_end' | 'exam_stop'
  description: string
  timestamp: string
  metadata?: Record<string, any>
}

// Initialize database tables if they don't exist
export const initializeDatabase = async () => {
  // Note: In a real implementation, these tables would be created via Supabase dashboard
  // This is just for development reference
  console.log('Database tables needed:')
  console.log('- exam_sessions')
  console.log('- violations') 
  console.log('- activities')
}
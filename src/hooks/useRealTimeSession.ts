import { useState, useEffect } from 'react'
import { supabase, ExamSession, Violation, Activity } from '@/lib/supabase'

export const useRealTimeSession = (sessionId?: string) => {
  const [session, setSession] = useState<ExamSession | null>(null)
  const [violations, setViolations] = useState<Violation[]>([])
  const [activities, setActivities] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!sessionId) return

    let mounted = true

    // Fetch initial data
    const fetchData = async () => {
      try {
        const [sessionResult, violationsResult, activitiesResult] = await Promise.all([
          supabase.from('exam_sessions').select('*').eq('id', sessionId).single(),
          supabase.from('violations').select('*').eq('session_id', sessionId),
          supabase.from('activities').select('*').eq('session_id', sessionId).order('timestamp', { ascending: false })
        ])

        if (!mounted) return

        if (sessionResult.data) setSession(sessionResult.data)
        if (violationsResult.data) setViolations(violationsResult.data)
        if (activitiesResult.data) setActivities(activitiesResult.data)
      } catch (error) {
        console.error('Error fetching session data:', error)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    fetchData()

    // Set up real-time subscriptions
    const sessionChannel = supabase
      .channel(`session-${sessionId}`)
      .on('postgres_changes', 
        { event: 'UPDATE', schema: 'public', table: 'exam_sessions', filter: `id=eq.${sessionId}` },
        (payload) => mounted && setSession(payload.new as ExamSession)
      )
      .subscribe()

    const violationsChannel = supabase
      .channel(`violations-${sessionId}`)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'violations', filter: `session_id=eq.${sessionId}` },
        (payload) => mounted && setViolations(prev => [payload.new as Violation, ...prev])
      )
      .subscribe()

    const activitiesChannel = supabase
      .channel(`activities-${sessionId}`)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'activities', filter: `session_id=eq.${sessionId}` },
        (payload) => mounted && setActivities(prev => [payload.new as Activity, ...prev])
      )
      .subscribe()

    return () => {
      mounted = false
      sessionChannel.unsubscribe()
      violationsChannel.unsubscribe()
      activitiesChannel.unsubscribe()
    }
  }, [sessionId])

  return { session, violations, activities, loading }
}

export const useRealTimeSessions = () => {
  const [sessions, setSessions] = useState<ExamSession[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    // Fetch initial active sessions
    const fetchSessions = async () => {
      try {
        const { data } = await supabase
          .from('exam_sessions')
          .select('*')
          .in('status', ['waiting', 'active', 'paused'])
          .order('started_at', { ascending: false })

        if (mounted && data) setSessions(data)
      } catch (error) {
        console.error('Error fetching sessions:', error)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    fetchSessions()

    // Set up real-time subscription for all sessions
    const channel = supabase
      .channel('all-sessions')
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'exam_sessions' },
        (payload) => mounted && setSessions(prev => [payload.new as ExamSession, ...prev])
      )
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'exam_sessions' },
        (payload) => mounted && setSessions(prev => prev.map(s => s.id === payload.new.id ? payload.new as ExamSession : s))
      )
      .subscribe()

    return () => {
      mounted = false
      channel.unsubscribe()
    }
  }, [])

  return { sessions, loading }
}
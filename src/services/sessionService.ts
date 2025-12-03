import { supabase, ExamSession, Violation, Activity } from '@/lib/supabase'

export const sessionService = {
  // Create a new exam session
  createSession: async (studentName: string, studentId: string, examName: string): Promise<string> => {
    const session: Partial<ExamSession> = {
      id: crypto.randomUUID(),
      student_name: studentName,
      student_id: studentId,
      exam_name: examName,
      status: 'waiting',
      started_at: new Date().toISOString(),
      camera_status: 'requesting',
      violations_count: 0,
      duration_minutes: 0
    }

    const { data, error } = await supabase
      .from('exam_sessions')
      .insert(session)
      .select()
      .single()

    if (error) throw error
    return data.id
  },

  // Update session status
  updateSession: async (sessionId: string, updates: Partial<ExamSession>) => {
    const { error } = await supabase
      .from('exam_sessions')
      .update(updates)
      .eq('id', sessionId)

    if (error) throw error
  },

  // Record a violation
  recordViolation: async (sessionId: string, type: Violation['type'], description: string, severity: Violation['severity'] = 'medium') => {
    const violation: Partial<Violation> = {
      id: crypto.randomUUID(),
      session_id: sessionId,
      type,
      description,
      severity,
      timestamp: new Date().toISOString()
    }

    const { error } = await supabase
      .from('violations')
      .insert(violation)

    if (error) throw error

    // Update violations count in session
    const { data: session } = await supabase
      .from('exam_sessions')
      .select('violations_count')
      .eq('id', sessionId)
      .single()

    if (session) {
      await supabase
        .from('exam_sessions')
        .update({ violations_count: session.violations_count + 1 })
        .eq('id', sessionId)
    }
  },

  // Record an activity
  recordActivity: async (sessionId: string, type: Activity['type'], description: string, metadata?: Record<string, any>) => {
    const activity: Partial<Activity> = {
      id: crypto.randomUUID(),
      session_id: sessionId,
      type,
      description,
      timestamp: new Date().toISOString(),
      metadata
    }

    const { error } = await supabase
      .from('activities')
      .insert(activity)

    if (error) throw error
  },

  // Save a snapshot image (data URL) to Supabase Storage and record it in DB
  saveSnapshot: async (sessionId: string, dataUrl: string) => {
    // Expect a data URL like "data:image/jpeg;base64,/9j/..."
    const toBlob = (dataUrl: string): Blob => {
      const [header, base64] = dataUrl.split(',');
      const mimeMatch = /data:(.*?);base64/.exec(header || '')
      const mime = mimeMatch?.[1] || 'image/jpeg'
      const bin = atob(base64 || '')
      const len = bin.length
      const arr = new Uint8Array(len)
      for (let i = 0; i < len; i++) arr[i] = bin.charCodeAt(i)
      return new Blob([arr], { type: mime })
    }

    const blob = toBlob(dataUrl)
    const fileName = `${sessionId}/${Date.now()}.jpg`
    const bucket = 'snapshots'

    // Upload to storage (ensure bucket exists in Supabase)
    const { error: uploadErr } = await supabase.storage
      .from(bucket)
      .upload(fileName, blob, { contentType: blob.type, upsert: false })
    if (uploadErr) throw uploadErr

    // Get public URL (configure bucket as public or use signed URLs)
    const { data: pub } = supabase.storage.from(bucket).getPublicUrl(fileName)
    const publicUrl = pub?.publicUrl

    // Insert DB record
    const { error: insertErr } = await supabase
      .from('snapshots')
      .insert({
        id: crypto.randomUUID(),
        session_id: sessionId,
        image_data: null, // prefer storage
        storage_url: publicUrl,
      })
    if (insertErr) throw insertErr

    // Also log activity
    await sessionService.recordActivity(sessionId, 'camera_change', 'Snapshot captured', { storage_url: publicUrl })

    return publicUrl
  },

  // Record risk metrics and optionally update session's overall risk score
  recordRiskMetric: async (
    sessionId: string,
    metrics: {
      face_presence?: number
      multi_face?: number
      gaze_away?: number
      tab_switch?: number
      behavior_score?: number
      audio_noise?: number
      overall_score: number
    }
  ) => {
    const row = {
      id: crypto.randomUUID(),
      session_id: sessionId,
      ...metrics,
    }
    const { error } = await supabase.from('risk_metrics').insert(row)
    if (error) throw error

    // Update session risk_score for quick display
    await supabase
      .from('exam_sessions')
      .update({ risk_score: metrics.overall_score })
      .eq('id', sessionId)
  },

  // Update camera status
  updateCameraStatus: async (sessionId: string, status: ExamSession['camera_status']) => {
    await supabase
      .from('exam_sessions')
      .update({ camera_status: status })
      .eq('id', sessionId)

    // Record activity
    await sessionService.recordActivity(
      sessionId, 
      'camera_change', 
      `Camera status changed to ${status}`
    )
  },

  // Update session duration
  updateDuration: async (sessionId: string, minutes: number) => {
    await supabase
      .from('exam_sessions')
      .update({ duration_minutes: minutes })
      .eq('id', sessionId)
  }
}
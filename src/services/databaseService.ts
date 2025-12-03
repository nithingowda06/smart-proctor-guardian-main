// Database Service - Postgres (Neon) Backend Integration
// Use the environment variable or default to port 3002
const RAW_API_BASE = (import.meta as any).env?.VITE_DB_API_URL || 'http://localhost:3002/api';
export const API_BASE_URL = RAW_API_BASE;

// ==================== EXAMS ====================

export const examService = {
  // Get all exams
  async getAllExams() {
    const response = await fetch(`${API_BASE_URL}/exams`);
    if (!response.ok) throw new Error('Failed to fetch exams');
    return response.json();
  },

  // Get exam by code
  async getExamByCode(code: string) {
    const response = await fetch(`${API_BASE_URL}/exams/code/${code}`);
    if (!response.ok) throw new Error('Exam not found');
    return response.json();
  },

  // Create exam
  async createExam(examData: {
    title: string;
    code: string;
    subject: string;
    duration: number;
    description?: string;
    is_active?: boolean;
    created_by: string;
  }) {
    const response = await fetch(`${API_BASE_URL}/exams`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(examData),
    });
    if (!response.ok) throw new Error('Failed to create exam');
    return response.json();
  },

  // Update exam
  async updateExam(id: number, examData: any) {
    const response = await fetch(`${API_BASE_URL}/exams/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(examData),
    });
    if (!response.ok) throw new Error('Failed to update exam');
    return response.json();
  },

  // Delete exam
  async deleteExam(id: number) {
    const response = await fetch(`${API_BASE_URL}/exams/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) throw new Error('Failed to delete exam');
    return response.json();
  },
};

// ==================== QUESTIONS ====================

export const questionService = {
  // Get questions by exam ID
  async getQuestionsByExamId(examId: number) {
    const response = await fetch(`${API_BASE_URL}/questions/exam/${examId}`);
    if (!response.ok) throw new Error('Failed to fetch questions');
    const questions = await response.json();
    // Parse options JSON
    return questions.map((q: any) => ({
      ...q,
      options: typeof q.options === 'string' ? JSON.parse(q.options) : q.options,
    }));
  },

  // Create question
  async createQuestion(questionData: {
    exam_id: number;
    question_text: string;
    options: string[];
    correct_answer?: string;
    order_index?: number;
  }) {
    const response = await fetch(`${API_BASE_URL}/questions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(questionData),
    });
    if (!response.ok) throw new Error('Failed to create question');
    return response.json();
  },

  // Update question
  async updateQuestion(id: number, questionData: any) {
    const response = await fetch(`${API_BASE_URL}/questions/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(questionData),
    });
    if (!response.ok) throw new Error('Failed to update question');
    return response.json();
  },

  // Delete question
  async deleteQuestion(id: number) {
    const response = await fetch(`${API_BASE_URL}/questions/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) throw new Error('Failed to delete question');
    return response.json();
  },
};

// ==================== SESSIONS ====================

export const dbSessionService = {
  // Get all sessions
  async getAllSessions() {
    const response = await fetch(`${API_BASE_URL}/sessions`);
    if (!response.ok) throw new Error('Failed to fetch sessions');
    return response.json();
  },

  // Get session by ID
  async getSessionById(id: string) {
    const response = await fetch(`${API_BASE_URL}/sessions/${id}`);
    if (!response.ok) throw new Error('Session not found');
    return response.json();
  },

  // Create session
  async createSession(sessionData: {
    student_name: string;
    student_id: string;
    exam_id?: number;
    exam_title: string;
    status?: string;
  }) {
    const response = await fetch(`${API_BASE_URL}/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sessionData),
    });
    if (!response.ok) throw new Error('Failed to create session');
    return response.json();
  },

  // Update session
  async updateSession(id: string, updates: {
    status?: string;
    ended_at?: string;
    camera_status?: string;
  }) {
    const response = await fetch(`${API_BASE_URL}/sessions/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    if (!response.ok) throw new Error('Failed to update session');
    return response.json();
  },
};

// ==================== VIOLATIONS ====================

export const violationService = {
  // Get violations by session ID
  async getViolationsBySessionId(sessionId: string) {
    const response = await fetch(`${API_BASE_URL}/violations/session/${sessionId}`);
    if (!response.ok) throw new Error('Failed to fetch violations');
    return response.json();
  },

  // Create violation
  async createViolation(violationData: {
    session_id?: string;
    student_id: string;
    student_name: string;
    exam_code: string;
    type: string;
    message: string;
    severity: 'low' | 'medium' | 'high';
    status?: string;
  }) {
    const response = await fetch(`${API_BASE_URL}/violations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(violationData),
    });
    if (!response.ok) throw new Error('Failed to record violation');
    return response.json();
  },
};

// ==================== SNAPSHOTS ====================

export const snapshotService = {
  // Get snapshots by session ID
  async getSnapshotsBySessionId(sessionId: string) {
    const response = await fetch(`${API_BASE_URL}/snapshots/session/${sessionId}`);
    if (!response.ok) throw new Error('Failed to fetch snapshots');
    return response.json();
  },

  // Create snapshot
  async createSnapshot(snapshotData: {
    session_id?: string;
    student_id: string;
    student_name: string;
    exam_code: string;
    image_data: string;
  }) {
    const response = await fetch(`${API_BASE_URL}/snapshots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(snapshotData),
    });
    if (!response.ok) throw new Error('Failed to save snapshot');
    return response.json();
  },
};

// ==================== ANSWERS ====================

export const answerService = {
  // Get answers by session ID
  async getAnswersBySessionId(sessionId: string) {
    const response = await fetch(`${API_BASE_URL}/answers/session/${sessionId}`);
    if (!response.ok) throw new Error('Failed to fetch answers');
    return response.json();
  },

  // Save/Update answer
  async saveAnswer(answerData: {
    session_id: string;
    question_id: number;
    answer: string;
    is_flagged?: boolean;
  }) {
    const response = await fetch(`${API_BASE_URL}/answers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(answerData),
    });
    if (!response.ok) throw new Error('Failed to save answer');
    return response.json();
  },
};

// ==================== ACTIVITIES ====================

export const activityService = {
  // Get activities by session ID
  async getActivitiesBySessionId(sessionId: string) {
    const response = await fetch(`${API_BASE_URL}/activities/session/${sessionId}`);
    if (!response.ok) throw new Error('Failed to fetch activities');
    return response.json();
  },

  // Create activity
  async createActivity(activityData: {
    session_id: string;
    activity_type: string;
    description: string;
    metadata?: any;
  }) {
    const response = await fetch(`${API_BASE_URL}/activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(activityData),
    });
    if (!response.ok) throw new Error('Failed to record activity');
    return response.json();
  },
};

// ==================== HELPER FUNCTIONS ====================

// Sync localStorage data to MySQL (migration helper)
export async function syncLocalStorageToMySQL() {
  try {
    // Sync exams
    const examsData = localStorage.getItem('exams');
    if (examsData) {
      const exams = JSON.parse(examsData);
      for (const exam of exams) {
        try {
          await examService.createExam({
            title: exam.title,
            code: exam.code,
            subject: exam.subject || 'General',
            duration: exam.duration || 60,
            description: exam.description || '',
            is_active: exam.isActive ?? true,
            created_by: exam.createdBy || 'system',
          });
        } catch (error) {
          console.error('Error syncing exam:', exam.code, error);
        }
      }
    }

    // Sync questions
    const questionsData = localStorage.getItem('questions');
    if (questionsData) {
      const questions = JSON.parse(questionsData);
      for (const question of questions) {
        try {
          await questionService.createQuestion({
            exam_id: question.examId,
            question_text: question.questionText || question.title,
            options: question.options || [],
            correct_answer: question.correctAnswer,
            order_index: question.orderIndex || 0,
          });
        } catch (error) {
          console.error('Error syncing question:', error);
        }
      }
    }

    console.log('✅ Data synced to MySQL successfully');
    return { success: true };
  } catch (error) {
    console.error('❌ Error syncing data to MySQL:', error);
    return { success: false, error };
  }
}

// Check if MySQL backend is available
export async function checkDatabaseConnection() {
  try {
    const response = await fetch(`${API_BASE_URL}/exams`);
    return response.ok;
  } catch (error) {
    console.error('Database connection failed:', error);
    return false;
  }
}

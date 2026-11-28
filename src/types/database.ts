export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type Table<Row, Insert, Update> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] }
type Timestamp = string

export type Database = {
  public: {
    Tables: {
      profiles: Table<{ id: string; email: string; full_name: string | null; avatar_url: string | null; role: 'student' | 'researcher' | 'admin'; created_at: Timestamp; updated_at: Timestamp }, { id?: string; email: string; full_name?: string | null; avatar_url?: string | null; role?: 'student' | 'researcher' | 'admin' }, { full_name?: string | null; avatar_url?: string | null }>;
      scenarios: Table<{ id: string; title: string; category: ScenarioCategory; difficulty: Difficulty; context: string | null; sender: string | null; sender_avatar: string | null; content: string; correct_action: string; explanation: string | null; learning_objective: string | null; threat_level: ThreatLevel | null; created_at: Timestamp; updated_at: Timestamp }, { id?: string; title: string; category: ScenarioCategory; difficulty: Difficulty; context?: string | null; sender?: string | null; sender_avatar?: string | null; content: string; correct_action: string; explanation?: string | null; learning_objective?: string | null; threat_level?: ThreatLevel | null }, Partial<{ title: string; category: ScenarioCategory; difficulty: Difficulty; context: string | null; sender: string | null; sender_avatar: string | null; content: string; correct_action: string; explanation: string | null; learning_objective: string | null; threat_level: ThreatLevel | null }>>;
      scenario_questions: Table<{ id: string; scenario_id: string; question: string; question_type: QuestionType; sort_order: number }, { id?: string; scenario_id: string; question: string; question_type: QuestionType; sort_order?: number }, Partial<{ question: string; question_type: QuestionType; sort_order: number }>>;
      scenario_answers: Table<{ id: string; question_id: string; answer_text: string; is_correct: boolean; sort_order: number }, { id?: string; question_id: string; answer_text: string; is_correct?: boolean; sort_order?: number }, Partial<{ answer_text: string; is_correct: boolean; sort_order: number }>>;
      red_flags: Table<{ id: string; name: string; description: string | null; category: string | null }, { id?: string; name: string; description?: string | null; category?: string | null }, Partial<{ name: string; description: string | null; category: string | null }>>;
      scenario_red_flags: Table<{ scenario_id: string; red_flag_id: string }, { scenario_id: string; red_flag_id: string }, never>;
      attempts: Table<{ id: string; user_id: string; scenario_id: string; decision_score: number | null; red_flag_score: number | null; overall_score: number | null; time_spent_seconds: number | null; completed: boolean; created_at: Timestamp }, { id?: string; user_id?: string; scenario_id: string; decision_score?: number | null; red_flag_score?: number | null; overall_score?: number | null; time_spent_seconds?: number | null; completed?: boolean }, Partial<{ decision_score: number | null; red_flag_score: number | null; overall_score: number | null; time_spent_seconds: number | null; completed: boolean }>>;
      attempt_answers: Table<{ id: string; attempt_id: string; question_id: string; selected_answer_id: string | null; is_correct: boolean | null; created_at: Timestamp }, { id?: string; attempt_id: string; question_id: string; selected_answer_id?: string | null; is_correct?: boolean | null }, never>;
      user_detected_red_flags: Table<{ attempt_id: string; red_flag_id: string }, { attempt_id: string; red_flag_id: string }, never>;
      ai_feedback: Table<{ id: string; user_id: string; attempt_id: string; summary: string | null; mistakes: Json | null; recommendations: Json | null; next_topic: string | null; provider: string | null; created_at: Timestamp }, { id?: string; user_id: string; attempt_id: string; summary?: string | null; mistakes?: Json | null; recommendations?: Json | null; next_topic?: string | null; provider?: string | null }, never>;
      assessment_sessions: Table<{ id: string; user_id: string; assessment_type: AssessmentType; started_at: Timestamp; completed_at: Timestamp | null; status: AssessmentStatus }, { id?: string; user_id?: string; assessment_type: AssessmentType; started_at?: Timestamp; completed_at?: Timestamp | null; status?: AssessmentStatus }, Partial<{ completed_at: Timestamp | null; status: AssessmentStatus }>>;
      assessment_results: Table<{ id: string; session_id: string; user_id: string; overall_score: number | null; phishing_score: number | null; social_engineering_score: number | null; account_security_score: number | null; links_score: number | null; digital_hygiene_score: number | null; created_at: Timestamp }, { id?: string; session_id: string; user_id?: string; overall_score?: number | null; phishing_score?: number | null; social_engineering_score?: number | null; account_security_score?: number | null; links_score?: number | null; digital_hygiene_score?: number | null }, never>;
      learning_sessions: Table<{ id: string; user_id: string; started_at: Timestamp; completed_at: Timestamp | null; scenarios_completed: number; total_score: number | null }, { id?: string; user_id?: string; started_at?: Timestamp; completed_at?: Timestamp | null; scenarios_completed?: number; total_score?: number | null }, Partial<{ completed_at: Timestamp | null; scenarios_completed: number; total_score: number | null }>>;
      achievements: Table<{ id: string; name: string; description: string | null; icon: string | null; requirement_type: string | null; requirement_value: number | null }, { id?: string; name: string; description?: string | null; icon?: string | null; requirement_type?: string | null; requirement_value?: number | null }, Partial<{ name: string; description: string | null; icon: string | null; requirement_type: string | null; requirement_value: number | null }>>;
      user_achievements: Table<{ user_id: string; achievement_id: string; unlocked_at: Timestamp }, { user_id?: string; achievement_id: string; unlocked_at?: Timestamp }, never>;
    }
    Views: {
      scenario_catalog: { Row: Pick<Database['public']['Tables']['scenarios']['Row'], 'id' | 'title' | 'category' | 'difficulty' | 'context' | 'sender' | 'sender_avatar' | 'content' | 'learning_objective' | 'threat_level' | 'created_at' | 'updated_at'>; Relationships: [] }
      scenario_answers_public: { Row: Pick<Database['public']['Tables']['scenario_answers']['Row'], 'id' | 'question_id' | 'answer_text' | 'sort_order'>; Relationships: [] }
    research_summary: {
    Row: ResearchSummary
    Relationships: []
  }
}
    Functions: {
      start_assessment: { Args: Record<string, never>; Returns: Json }
      submit_assessment: { Args: { p_session_id: string; p_answers: Json }; Returns: Json }
      submit_scenario_attempt: { Args: { p_scenario_id: string; p_question_id: string; p_answer_id: string; p_flag_ids?: string[] }; Returns: Json }
      admin_get_scenario: { Args: { p_scenario_id: string }; Returns: Json }
      admin_save_scenario: { Args: { p_scenario_id: string | null; p_payload: Json }; Returns: string }
      admin_delete_scenario: { Args: { p_scenario_id: string }; Returns: undefined }
      get_research_summary: { Args: Record<string, never>; Returns: ResearchSummary[] }
      get_research_export: { Args: Record<string, never>; Returns: ResearchExportRow[] }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

export type ScenarioCategory = 'PHISHING' | 'SOCIAL_ENGINEERING' | 'FAKE_WEBSITE' | 'ACCOUNT_SECURITY' | 'SCAM' | 'DIGITAL_HYGIENE'
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD'
export type ThreatLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
export type QuestionType = 'SINGLE_CHOICE' | 'MULTI_CHOICE'
export type AssessmentType = 'INITIAL' | 'FINAL'
export type AssessmentStatus = 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED'
export type ResearchSummary = { participants_count: number; average_initial_score: number | null; average_final_score: number | null; average_improvement: number | null; average_phishing_before: number | null; average_phishing_after: number | null; average_social_engineering_before: number | null; average_social_engineering_after: number | null; average_account_security_before: number | null; average_account_security_after: number | null; average_links_before: number | null; average_links_after: number | null; average_digital_hygiene_before: number | null; average_digital_hygiene_after: number | null }
export type ResearchExportRow = { participant_code: string; initial_score: number | null; final_score: number | null; improvement: number | null; phishing_before: number | null; phishing_after: number | null; social_engineering_before: number | null; social_engineering_after: number | null; account_security_before: number | null; account_security_after: number | null; links_before: number | null; links_after: number | null; digital_hygiene_before: number | null; digital_hygiene_after: number | null }

import React, { useState, useCallback } from 'react';
import './App.css';

interface Question {
  id: number;
  text: string;
  question_type: string;
  difficulty: string;
}

interface InterviewSession {
  session_id: string;
  candidate_name: string;
  start_time: string;
  current_question: number;
  status: string;
  total_score: number;
}

interface FinalReport {
  candidate_name: string;
  total_score: number;
  max_score: number;
  percentage: number;
  performance_by_category: Record<string, { average_score: number; questions_count: number }>;
  detailed_report: string;
  interview_duration: string;
  completion_date: string;
}

type InterviewPhase = 'welcome' | 'introduction' | 'questions' | 'completed' | 'report';

// Move component functions outside to prevent re-creation on every render
const WelcomePhase: React.FC<{
  candidateName: string;
  setCandidateName: (name: string) => void;
  startInterview: () => void;
  loading: boolean;
}> = ({ candidateName, setCandidateName, startInterview, loading }) => (
  <div className="welcome-container">
    <div className="card shadow-lg">
      <div className="card-header bg-primary text-white">
        <h1 className="mb-0">🎯 AI-Powered Excel Mock Interviewer</h1>
      </div>
      <div className="card-body p-5">
        <div className="text-center mb-4">
          <div className="mb-4">
            <span className="badge bg-success me-2">AI-Driven Assessment</span>
            <span className="badge bg-info me-2">Real-time Feedback</span>
            <span className="badge bg-warning">Comprehensive Report</span>
          </div>
          <p className="lead text-muted">
            Test your Microsoft Excel proficiency with our intelligent interviewer
          </p>
        </div>
        
        <div className="row mb-4">
          <div className="col-md-4 text-center mb-3">
            <div className="feature-icon">📊</div>
            <h5>7 Expert Questions</h5>
            <small className="text-muted">Covering all Excel skill levels</small>
          </div>
          <div className="col-md-4 text-center mb-3">
            <div className="feature-icon">🤖</div>
            <h5>AI Evaluation</h5>
            <small className="text-muted">Instant feedback on your answers</small>
          </div>
          <div className="col-md-4 text-center mb-3">
            <div className="feature-icon">📋</div>
            <h5>Detailed Report</h5>
            <small className="text-muted">Complete performance analysis</small>
          </div>
        </div>

        <div className="mx-auto" style={{ maxWidth: '400px' }}>
          <div className="mb-3">
            <label className="form-label fw-bold">Enter Your Full Name</label>
            <input
              type="text"
              className="form-control form-control-lg"
              value={candidateName}
              onChange={(e) => setCandidateName(e.target.value)}
              placeholder="e.g., John Smith"
              onKeyPress={(e) => e.key === 'Enter' && startInterview()}
            />
          </div>
          <button
            className="btn btn-primary btn-lg w-100"
            onClick={startInterview}
            disabled={loading || !candidateName.trim()}
          >
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm me-2"></span>
                Starting Interview...
              </>
            ) : (
              'Start Interview'
            )}
          </button>
        </div>
      </div>
    </div>
  </div>
);

const IntroductionPhase: React.FC<{
  candidateName: string;
  introduction: string;
  beginQuestions: () => void;
}> = ({ candidateName, introduction, beginQuestions }) => (
  <div className="introduction-container">
    <div className="card shadow">
      <div className="card-header bg-success text-white">
        <h2 className="mb-0">Welcome, {candidateName}! 👋</h2>
      </div>
      <div className="card-body p-4">
        <div className="interview-intro">
          {introduction.split('\n').map((line, index) => (
            line.trim() ? (
              line.startsWith('•') ? (
                <div key={index} className="skill-point">
                  <i className="bi bi-check2-circle text-success me-2"></i>
                  {line.substring(1).trim()}
                </div>
              ) : (
                <p key={index} className={line.includes('Are you ready') ? 'lead fw-bold mt-4' : ''}>
                  {line}
                </p>
              )
            ) : null
          ))}
        </div>
        
        <div className="mt-4 p-3 bg-light rounded">
          <h5>📋 Interview Structure:</h5>
          <ul className="mb-0">
            <li>7 questions covering beginner to advanced Excel topics</li>
            <li>Each answer receives immediate AI-powered feedback</li>
            <li>Scores are provided on a 0-10 scale</li>
            <li>Comprehensive performance report at the end</li>
          </ul>
        </div>

        <div className="text-center mt-4">
          <button className="btn btn-success btn-lg px-5" onClick={beginQuestions}>
            Begin Interview →
          </button>
        </div>
      </div>
    </div>
  </div>
);

const QuestionsPhase: React.FC<{
  questionNumber: number;
  progress: string;
  currentQuestion: Question | null;
  showFeedback: boolean;
  userAnswer: string;
  setUserAnswer: (answer: string) => void;
  submitAnswer: () => void;
  loading: boolean;
  feedback: string;
  score: number;
  phase: InterviewPhase;
  generateFinalReport: () => void;
  nextQuestion: () => void;
}> = ({
  questionNumber,
  progress,
  currentQuestion,
  showFeedback,
  userAnswer,
  setUserAnswer,
  submitAnswer,
  loading,
  feedback,
  score,
  phase,
  generateFinalReport,
  nextQuestion
}) => (
  <div className="questions-container">
    <div className="row">
      <div className="col-12 mb-3">
        <div className="progress mb-2">
          <div 
            className="progress-bar"
            style={{ width: `${(questionNumber / 7) * 100}%` }}
          >
            {progress}
          </div>
        </div>
        <small className="text-muted">Question {questionNumber} of 7</small>
      </div>
    </div>

    <div className="card shadow">
      <div className="card-header d-flex justify-content-between align-items-center">
        <h3 className="mb-0">Question {questionNumber}</h3>
        {currentQuestion && (
          <span className={`badge ${
            currentQuestion.difficulty === 'beginner' ? 'bg-success' :
            currentQuestion.difficulty === 'intermediate' ? 'bg-warning' : 'bg-danger'
          }`}>
            {currentQuestion.difficulty.toUpperCase()}
          </span>
        )}
      </div>
      <div className="card-body">
        {currentQuestion && (
          <>
            <div className="question-text mb-4 p-3 bg-light rounded">
              <p className="mb-2 fw-bold">{currentQuestion.text}</p>
              <small className="text-muted">
                Category: {currentQuestion.question_type.replace('_', ' ').toUpperCase()}
              </small>
            </div>

            {!showFeedback ? (
              <div className="answer-section">
                <label className="form-label fw-bold">Your Answer:</label>
                <textarea
                  className="form-control form-control-lg"
                  rows={6}
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  placeholder="Provide a detailed answer explaining your approach..."
                />
                <div className="mt-3 text-center">
                  <button
                    className="btn btn-primary btn-lg px-4"
                    onClick={submitAnswer}
                    disabled={loading || !userAnswer.trim()}
                  >
                    {loading ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2"></span>
                        Evaluating...
                      </>
                    ) : (
                      'Submit Answer'
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="feedback-section">
                <div className="row mb-4">
                  <div className="col-md-6">
                    <div className="score-display text-center p-3 bg-primary text-white rounded">
                      <h4 className="mb-0">Score: {score}/10</h4>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="progress-display text-center p-3 bg-info text-white rounded">
                      <h4 className="mb-0">Progress: {progress}</h4>
                    </div>
                  </div>
                </div>

                <div className="feedback-content p-3 border rounded">
                  <h5 className="text-primary mb-3">💡 AI Feedback:</h5>
                  <div className="feedback-text" style={{ whiteSpace: 'pre-line' }}>
                    {feedback}
                  </div>
                </div>

                <div className="text-center mt-4">
                  {phase === 'completed' ? (
                    <button className="btn btn-success btn-lg px-4" onClick={generateFinalReport}>
                      View Final Report →
                    </button>
                  ) : (
                    <button className="btn btn-primary btn-lg px-4" onClick={nextQuestion}>
                      Next Question →
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  </div>
);

const CompletedPhase: React.FC<{
  candidateName: string;
  generateFinalReport: () => void;
  loading: boolean;
}> = ({ candidateName, generateFinalReport, loading }) => (
  <div className="completed-container text-center">
    <div className="card shadow-lg">
      <div className="card-body p-5">
        <div className="mb-4">
          <div className="celebration-icon mb-3">🎉</div>
          <h2 className="text-success mb-3">Interview Completed!</h2>
          <p className="lead text-muted">
            Congratulations {candidateName}! You have successfully completed all 7 questions.
          </p>
        </div>

        <div className="completion-stats mb-4">
          <div className="row">
            <div className="col-md-4 mb-3">
              <div className="stat-card p-3 bg-light rounded">
                <h4 className="text-primary">7/7</h4>
                <small className="text-muted">Questions Answered</small>
              </div>
            </div>
            <div className="col-md-4 mb-3">
              <div className="stat-card p-3 bg-light rounded">
                <h4 className="text-success">✓</h4>
                <small className="text-muted">Interview Complete</small>
              </div>
            </div>
            <div className="col-md-4 mb-3">
              <div className="stat-card p-3 bg-light rounded">
                <h4 className="text-info">📊</h4>
                <small className="text-muted">Report Ready</small>
              </div>
            </div>
          </div>
        </div>

        <button
          className="btn btn-success btn-lg px-5"
          onClick={generateFinalReport}
          disabled={loading}
        >
          {loading ? (
            <>
              <span className="spinner-border spinner-border-sm me-2"></span>
              Generating Report...
            </>
          ) : (
            'Generate Final Report'
          )}
        </button>
      </div>
    </div>
  </div>
);

const ReportPhase: React.FC<{
  finalReport: FinalReport;
  restartInterview: () => void;
}> = ({ finalReport, restartInterview }) => (
  <div className="report-container">
    <div className="card shadow-lg">
      <div className="card-header bg-success text-white">
        <h2 className="mb-0">📊 Excel Skills Assessment Report</h2>
      </div>
      <div className="card-body">
        <div className="report-header mb-4">
          <div className="row">
            <div className="col-md-8">
              <h3>{finalReport.candidate_name}</h3>
              <p className="text-muted mb-0">
                Completed: {new Date(finalReport.completion_date).toLocaleDateString()} | 
                Duration: {finalReport.interview_duration}
              </p>
            </div>
            <div className="col-md-4 text-end">
              <div className="overall-score">
                <div className="score-circle bg-primary text-white d-inline-flex align-items-center justify-content-center rounded-circle" 
                     style={{ width: '80px', height: '80px' }}>
                  <div className="text-center">
                    <div className="fw-bold">{finalReport.percentage.toFixed(0)}%</div>
                    <small>Overall</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="performance-breakdown mb-4">
          <h4 className="mb-3">Performance by Category</h4>
          <div className="row">
            {Object.entries(finalReport.performance_by_category).map(([category, data]) => (
              <div key={category} className="col-md-6 mb-3">
                <div className="category-card p-3 border rounded">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <h6 className="mb-0">{category.replace('_', ' ').toUpperCase()}</h6>
                    <span className="badge bg-primary">{data.average_score.toFixed(1)}/10</span>
                  </div>
                  <div className="progress">
                    <div 
                      className="progress-bar" 
                      style={{ width: `${(data.average_score / 10) * 100}%` }}
                    ></div>
                  </div>
                  <small className="text-muted">{data.questions_count} question(s)</small>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="detailed-report mb-4">
          <h4 className="mb-3">Detailed Analysis</h4>
          <div className="report-content p-3 bg-light rounded" style={{ whiteSpace: 'pre-line' }}>
            {finalReport.detailed_report}
          </div>
        </div>

        <div className="text-center">
          <button className="btn btn-primary me-3" onClick={restartInterview}>
            Take Another Interview
          </button>
          <button className="btn btn-outline-secondary" onClick={() => window.print()}>
            Print Report
          </button>
        </div>
      </div>
    </div>
  </div>
);

function App() {
  const [phase, setPhase] = useState<InterviewPhase>('welcome');
  const [candidateName, setCandidateName] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [introduction, setIntroduction] = useState('');
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [userAnswer, setUserAnswer] = useState('');
  const [feedback, setFeedback] = useState('');
  const [score, setScore] = useState(0);
  const [progress, setProgress] = useState('0/7');
  const [loading, setLoading] = useState(false);
  const [finalReport, setFinalReport] = useState<FinalReport | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);

  const startInterview = useCallback(async () => {
    if (!candidateName.trim()) {
      alert('Please enter your name to start the interview.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('http://127.0.0.1:8000/start_interview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ candidate_name: candidateName }),
      });

      const data = await response.json();
      setSessionId(data.session_id);
      setIntroduction(data.introduction);
      setCurrentQuestion(data.first_question);
      setPhase('introduction');
    } catch (error) {
      console.error('Error starting interview:', error);
      alert('Failed to start interview. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [candidateName]);

  const beginQuestions = useCallback(() => {
    setPhase('questions');
  }, []);

  const submitAnswer = useCallback(async () => {
    if (!userAnswer.trim()) {
      alert('Please provide an answer before submitting.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('http://127.0.0.1:8000/evaluate_answer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          session_id: sessionId,
          question_id: questionNumber,
          answer: userAnswer,
        }),
      });

      const data = await response.json();
      setFeedback(data.feedback);
      setScore(data.score);
      setProgress(data.progress);
      setShowFeedback(true);

      if (data.is_complete) {
        setPhase('completed');
      } else if (data.next_question) {
        setCurrentQuestion(data.next_question);
      }
    } catch (error) {
      console.error('Error submitting answer:', error);
      alert('Failed to submit answer. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [userAnswer, sessionId, questionNumber]);

  const nextQuestion = useCallback(() => {
    setUserAnswer('');
    setFeedback('');
    setScore(0);
    setShowFeedback(false);
    setQuestionNumber(prev => prev + 1);
  }, []);

  const generateFinalReport = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`http://127.0.0.1:8000/generate_final_report?session_id=${sessionId}`, {
        method: 'POST',
      });

      const data = await response.json();
      setFinalReport(data);
      setPhase('report');
    } catch (error) {
      console.error('Error generating report:', error);
      alert('Failed to generate final report. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  const restartInterview = useCallback(() => {
    setCandidateName('');
    setSessionId('');
    setIntroduction('');
    setCurrentQuestion(null);
    setQuestionNumber(1);
    setUserAnswer('');
    setFeedback('');
    setScore(0);
    setProgress('0/7');
    setFinalReport(null);
    setShowFeedback(false);
    setPhase('welcome');
  }, []);

  return (
    <div className="App">
      <div className="container mt-4 mb-5">
        {phase === 'welcome' && (
          <WelcomePhase
            candidateName={candidateName}
            setCandidateName={setCandidateName}
            startInterview={startInterview}
            loading={loading}
          />
        )}
        {phase === 'introduction' && (
          <IntroductionPhase
            candidateName={candidateName}
            introduction={introduction}
            beginQuestions={beginQuestions}
          />
        )}
        {phase === 'questions' && (
          <QuestionsPhase
            questionNumber={questionNumber}
            progress={progress}
            currentQuestion={currentQuestion}
            showFeedback={showFeedback}
            userAnswer={userAnswer}
            setUserAnswer={setUserAnswer}
            submitAnswer={submitAnswer}
            loading={loading}
            feedback={feedback}
            score={score}
            phase={phase}
            generateFinalReport={generateFinalReport}
            nextQuestion={nextQuestion}
          />
        )}
        {phase === 'completed' && (
          <CompletedPhase
            candidateName={candidateName}
            generateFinalReport={generateFinalReport}
            loading={loading}
          />
        )}
        {phase === 'report' && finalReport && (
          <ReportPhase
            finalReport={finalReport}
            restartInterview={restartInterview}
          />
        )}
      </div>
    </div>
  );
}

export default App;

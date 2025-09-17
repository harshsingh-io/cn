from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import openai
import os
from dotenv import load_dotenv
import uuid
from datetime import datetime
from typing import List, Dict, Optional

load_dotenv()

app = FastAPI()

# CORS middleware
origins = [
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

openai.api_key = os.getenv("OPENAI_API_KEY", "YOUR_API_KEY")

class Question(BaseModel):
    id: int
    text: str
    question_type: str
    difficulty: str

class Answer(BaseModel):
    question_id: int
    question_text: str
    user_answer: str
    feedback: str
    score: int
    timestamp: datetime

class InterviewSession(BaseModel):
    session_id: str
    candidate_name: str
    start_time: datetime
    current_question: int
    answers: List[Answer]
    status: str
    total_score: int = 0

class StartInterviewRequest(BaseModel):
    candidate_name: str

class EvaluationRequest(BaseModel):
    session_id: str
    question_id: int
    answer: str

# Enhanced question database with more comprehensive Excel questions
questions_db = [
    Question(id=1, text="What is the Excel formula to calculate the sum of cells A1 to A10?", question_type="formula", difficulty="beginner"),
    Question(id=2, text="Explain the difference between a VLOOKUP and an HLOOKUP in Excel.", question_type="conceptual", difficulty="intermediate"),
    Question(id=3, text="How would you create a pivot table in Excel to analyze sales data by region and product?", question_type="practical", difficulty="intermediate"),
    Question(id=4, text="What is the INDEX-MATCH function combination and when would you use it instead of VLOOKUP?", question_type="advanced", difficulty="advanced"),
    Question(id=5, text="Explain how to use conditional formatting to highlight cells based on specific criteria.", question_type="formatting", difficulty="intermediate"),
    Question(id=6, text="What are the different types of charts available in Excel and when would you use each type?", question_type="visualization", difficulty="beginner"),
    Question(id=7, text="How would you use Excel's Goal Seek feature to solve for a target value?", question_type="analysis", difficulty="advanced"),
]

# In-memory session storage (in production, use a proper database)
sessions_db: Dict[str, InterviewSession] = {}

@app.get("/")
def read_root():
    return {"message": "Welcome to the AI-Powered Excel Mock Interviewer!"}

@app.post("/start_interview")
def start_interview(request: StartInterviewRequest):
    session_id = str(uuid.uuid4())
    session = InterviewSession(
        session_id=session_id,
        candidate_name=request.candidate_name,
        start_time=datetime.now(),
        current_question=0,
        answers=[],
        status="started"
    )
    sessions_db[session_id] = session
    
    return {
        "session_id": session_id,
        "message": f"Hello {request.candidate_name}! Welcome to the AI-Powered Excel Mock Interviewer.",
        "introduction": """I'm your AI interviewer designed to assess your Microsoft Excel proficiency. 

This interview will evaluate your skills across different areas:
• Basic formulas and functions
• Data analysis and pivot tables  
• Advanced lookup functions
• Data visualization and charts
• Conditional formatting
• Problem-solving with Excel tools

The interview consists of 7 questions covering beginner to advanced topics. Each answer will be evaluated and you'll receive immediate feedback. At the end, you'll get a comprehensive performance report with recommendations.

Are you ready to begin?""",
        "total_questions": len(questions_db),
        "first_question": questions_db[0].dict() if questions_db else None
    }

@app.get("/questions")
def get_questions():
    return questions_db

@app.get("/session/{session_id}")
def get_session(session_id: str):
    if session_id not in sessions_db:
        raise HTTPException(status_code=404, detail="Session not found")
    return sessions_db[session_id]

@app.post("/evaluate_answer")
def evaluate_answer(req: EvaluationRequest):
    if req.session_id not in sessions_db:
        raise HTTPException(status_code=404, detail="Session not found")
    
    session = sessions_db[req.session_id]
    
    if req.question_id > len(questions_db):
        raise HTTPException(status_code=400, detail="Invalid question ID")
    
    question = questions_db[req.question_id - 1]
    
    # Enhanced evaluation prompt
    evaluation_prompt = f"""You are an expert Excel interviewer evaluating a candidate's response. 

Question: {question.text}
Question Type: {question.question_type}
Difficulty: {question.difficulty}
Candidate's Answer: {req.answer}

Please provide:
1. A score from 0-10 (0=completely wrong, 10=perfect answer)
2. Detailed feedback explaining what's correct/incorrect
3. Better approaches or additional insights if applicable
4. Specific Excel techniques mentioned

Format your response as:
SCORE: [0-10]
FEEDBACK: [Your detailed evaluation]

Be encouraging but honest. Provide constructive guidance for improvement."""

    try:
        response = openai.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "You are an expert Excel trainer and interviewer with 15+ years of experience evaluating technical skills."},
                {"role": "user", "content": evaluation_prompt}
            ]
        )
        
        ai_response = response.choices[0].message.content
        
        # Parse score and feedback
        lines = ai_response.split('\n')
        score = 5  # default score
        feedback = ai_response
        
        for line in lines:
            if line.startswith('SCORE:'):
                try:
                    score = int(line.split(':')[1].strip())
                except:
                    score = 5
            elif line.startswith('FEEDBACK:'):
                feedback = line.split(':', 1)[1].strip()
                # Add remaining lines to feedback
                remaining_lines = lines[lines.index(line)+1:]
                if remaining_lines:
                    feedback += '\n' + '\n'.join(remaining_lines)
        
        # Create answer record
        answer_record = Answer(
            question_id=req.question_id,
            question_text=question.text,
            user_answer=req.answer,
            feedback=feedback,
            score=score,
            timestamp=datetime.now()
        )
        
        # Update session
        session.answers.append(answer_record)
        session.total_score += score
        session.current_question = req.question_id
        
        # Check if interview is complete
        is_complete = len(session.answers) >= len(questions_db)
        if is_complete:
            session.status = "completed"
        
        # Get next question
        next_question = None
        if not is_complete and req.question_id < len(questions_db):
            next_question = questions_db[req.question_id].dict()
        
        return {
            "feedback": feedback,
            "score": score,
            "is_complete": is_complete,
            "next_question": next_question,
            "progress": f"{len(session.answers)}/{len(questions_db)}"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error evaluating answer: {str(e)}")

@app.post("/generate_final_report")
def generate_final_report(session_id: str):
    if session_id not in sessions_db:
        raise HTTPException(status_code=404, detail="Session not found")
    
    session = sessions_db[session_id]
    
    if session.status != "completed":
        raise HTTPException(status_code=400, detail="Interview not completed")
    
    # Calculate performance metrics
    total_possible = len(questions_db) * 10
    percentage_score = (session.total_score / total_possible) * 100
    
    # Categorize performance by question type
    performance_by_type = {}
    for answer in session.answers:
        question = next(q for q in questions_db if q.id == answer.question_id)
        if question.question_type not in performance_by_type:
            performance_by_type[question.question_type] = []
        performance_by_type[question.question_type].append(answer.score)
    
    # Generate comprehensive report using AI
    report_prompt = f"""Generate a comprehensive Excel skills assessment report for {session.candidate_name}.

Interview Results:
- Total Score: {session.total_score}/{total_possible} ({percentage_score:.1f}%)
- Questions Answered: {len(session.answers)}
- Interview Duration: {datetime.now() - session.start_time}

Performance by Category:
"""
    
    for category, scores in performance_by_type.items():
        avg_score = sum(scores) / len(scores)
        report_prompt += f"- {category.title()}: {avg_score:.1f}/10\n"
    
    report_prompt += f"""

Individual Question Performance:
"""
    for answer in session.answers:
        question = next(q for q in questions_db if q.id == answer.question_id)
        report_prompt += f"Q{answer.question_id} ({question.difficulty}): {answer.score}/10\n"
    
    report_prompt += """

Please provide:
1. Overall skill level assessment (Beginner/Intermediate/Advanced)
2. Key strengths demonstrated
3. Areas needing improvement
4. Specific Excel skills to develop
5. Learning recommendations and next steps
6. Hiring recommendation (Strong Hire/Hire/No Hire) with justification

Make it professional yet encouraging, suitable for both candidate feedback and hiring manager review."""

    try:
        response = openai.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "You are a senior Excel trainer and hiring manager who writes detailed, actionable performance reports."},
                {"role": "user", "content": report_prompt}
            ]
        )
        
        final_report = response.choices[0].message.content
        
        return {
            "candidate_name": session.candidate_name,
            "total_score": session.total_score,
            "max_score": total_possible,
            "percentage": percentage_score,
            "performance_by_category": {
                category: {
                    "average_score": sum(scores) / len(scores),
                    "questions_count": len(scores)
                } for category, scores in performance_by_type.items()
            },
            "detailed_report": final_report,
            "interview_duration": str(datetime.now() - session.start_time),
            "completion_date": datetime.now().isoformat()
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating report: {str(e)}")

@app.get("/sample_transcript/{session_id}")
def get_sample_transcript(session_id: str):
    """Generate a sample interview transcript for demonstration"""
    if session_id not in sessions_db:
        raise HTTPException(status_code=404, detail="Session not found")
    
    session = sessions_db[session_id]
    
    transcript = f"""AI-POWERED EXCEL MOCK INTERVIEW TRANSCRIPT
===============================================
Candidate: {session.candidate_name}
Date: {session.start_time.strftime('%Y-%m-%d %H:%M:%S')}
Session ID: {session_id}

INTERVIEWER: Hello {session.candidate_name}! Welcome to the AI-Powered Excel Mock Interviewer. I'm here to assess your Microsoft Excel skills through a series of questions covering different aspects of Excel proficiency.

"""
    
    for i, answer in enumerate(session.answers):
        question = next(q for q in questions_db if q.id == answer.question_id)
        transcript += f"""
QUESTION {i+1} ({question.difficulty.upper()}):
{question.text}

CANDIDATE RESPONSE:
{answer.user_answer}

INTERVIEWER EVALUATION:
Score: {answer.score}/10
{answer.feedback}

"""
    
    if session.status == "completed":
        transcript += f"""
INTERVIEW SUMMARY:
=================
Total Score: {session.total_score}/{len(questions_db) * 10} ({(session.total_score / (len(questions_db) * 10)) * 100:.1f}%)
Questions Completed: {len(session.answers)}/{len(questions_db)}
Duration: {datetime.now() - session.start_time}

Thank you for completing the Excel skills assessment. Your detailed performance report has been generated and can be accessed separately.
"""
    
    return {"transcript": transcript}

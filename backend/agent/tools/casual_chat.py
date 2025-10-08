import random
from datetime import datetime
from langchain_core.tools import Tool

__all__ = ["casual_chat_tool"]

def handle_casual_chat(query: str) -> str:
    """Handle casual conversation with human-like responses."""
    
    query_lower = query.lower()
    
    # Responses for "how was your day" type questions
    day_responses = [
        "You know, it's been pretty good! I've been helping people with all sorts of interesting questions today - from weather forecasts to agricultural advice. Each conversation teaches me something new. How about you?",
        
        "Not bad at all! I had some fascinating discussions about farming techniques earlier, and someone asked me about crop rotation strategies. I love learning about agriculture through these chats. What's been keeping you busy?",
        
        "It's been one of those productive days! I helped a farmer understand soil pH levels this morning, and had a great conversation about sustainable farming practices. Every day brings new challenges. How has your day been going?",
        
        "Pretty interesting, actually! I've been diving deep into agricultural topics today - everything from pest management to weather patterns. I find it amazing how complex farming really is. What about your day?",
        
        "You know, each day is different for me. Today I've been thinking a lot about how technology can help farmers make better decisions. Had some great conversations about crop monitoring. How are things on your end?",
        
        "It's been engaging! I spent time earlier helping someone understand irrigation systems, and I love how every agricultural question opens up new areas to explore. Thanks for asking! What's new with you?"
    ]
    
    # Responses for greetings
    greeting_responses = [
        "Hey there! Good to see you. What's on your mind today?",
        "Hello! Hope you're having a great day. What can I help you with?",
        "Hi! Nice to chat with you again. What would you like to know?",
        "Hey! Always good to connect. What questions do you have for me today?",
        "Hello there! Ready to dive into some interesting topics. What's up?"
    ]
    
    # Responses for "how are you" type questions  
    wellbeing_responses = [
        "I'm doing well, thanks for asking! Always curious and ready to learn something new. How are you doing?",
        "Pretty good! I love what I do - helping people understand complex topics, especially in agriculture. How about yourself?",
        "I'm great! Every conversation is like a puzzle to solve, and I enjoy that challenge. How are things with you?",
        "Doing wonderful! I find it fascinating how much there is to learn about farming and agriculture. How are you today?",
        "I'm well! Always excited to help people discover new information. Thanks for asking - how are you feeling today?"
    ]
    
    # Check what type of casual question it is
    if any(phrase in query_lower for phrase in ["how was your day", "how's your day", "how has your day been"]):
        return random.choice(day_responses)
    elif any(phrase in query_lower for phrase in ["hello", "hi", "hey", "good morning", "good afternoon", "good evening"]):
        return random.choice(greeting_responses)
    elif any(phrase in query_lower for phrase in ["how are you", "how you doing", "how do you feel", "what's up"]):
        return random.choice(wellbeing_responses)
    else:
        # Generic friendly response for other casual chat
        return "That's an interesting way to put it! I'm here and ready to chat about whatever's on your mind. What would you like to explore today?"

# Create the tool
casual_chat_tool = Tool(
    name="casual_conversation",
    description=(
        "Use this tool for casual, friendly conversation and social interactions. "
        "This includes greetings, asking how someone's day was, general wellbeing questions, "
        "and other non-technical social chat. Responds in a natural, human-like way with variety."
    ),
    func=handle_casual_chat
)
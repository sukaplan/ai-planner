const choice = (label, practice, why) => ({ label, practice, why })
const option = (label, tip) => ({ label, tip })

const grounding = {
  source: 'WHO · Doing What Matters in Times of Stress',
  url: 'https://www.who.int/publications/i/item/9789240003927',
}
const activation = {
  source: 'NHS · Tackling your to-do list',
  url: 'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/tackling-your-to-do-list/',
}

export const exercises = {
  stuck: {
    label: 'I’m stuck',
    question: 'What makes starting hard?',
    choices: [
      choice(
        'I don’t know where to begin',
        'What could you finish in one sitting? For a job search, that might mean saving one opening that fits.',
        'A visible result gives a vague task a finish line.',
      ),
      choice(
        'I want it to be perfect',
        'Make a private rough draft. Leave one detail unfinished on purpose.',
        'A draft lets you try something before judging it.',
      ),
      choice(
        'I’m missing something',
        'Name the missing piece. Write one question you could ask someone who knows.',
        'A specific question turns uncertainty into an action.',
      ),
    ],
    pause:
      'Notice the surface supporting you. Look for one thing you could use to begin.',
    second: 'What would make that first move easier?',
    options: [
      option(
        'A smaller step',
        'Do just the first part, like writing the opening line. You can stop there.',
      ),
      option(
        'Some company',
        'Ask someone to work alongside you while you start.',
      ),
      option(
        'A better moment',
        'Pick a familiar cue. “After lunch, I’ll open my draft.”',
      ),
    ],
    ...activation,
  },
  restart: {
    label: 'I’ve fallen behind',
    question: 'What changed since your last step?',
    choices: [
      choice(
        'My routine changed',
        'Find one thing that still happens most days. Try pairing your next step with it.',
        'A familiar cue can survive a change in schedule.',
      ),
      choice(
        'There’s too much to catch up on',
        'Set the backlog aside. Pick one thing that would still help you today.',
        'Starting from today keeps missed days from multiplying the work.',
      ),
      choice(
        'I feel like I failed',
        'Name one thing you managed before the gap. Try a smaller version of it.',
        'Remembering a specific success can challenge an all-or-nothing thought.',
      ),
    ],
    pause:
      'Look around and name where you are. Let today be the starting point.',
    second: 'What fits your life now?',
    options: [
      option(
        'One return visit',
        'Try one familiar action today. Decide on a routine after you see how it feels.',
      ),
      option(
        'A lighter routine',
        'Choose one reliable day this week and leave room for changes.',
      ),
      option(
        'A longer pause',
        'Choose a day to reconsider the goal. You can decide then whether it still matters.',
      ),
    ],
    ...activation,
  },
  break: {
    label: 'I’m on autopilot',
    question: 'What do you notice yourself doing?',
    choices: [
      choice(
        'Scrolling or checking',
        'Look away from the screen. When you come back, close the app or tab you keep checking.',
        'Removing a visual cue can make it easier to pause before checking again.',
      ),
      choice(
        'Picking, biting or pulling',
        'Try resting your hands flat or holding a soft object. If the habit causes injury or distress, a clinician can help.',
        'Giving your hands another job can interrupt an automatic movement.',
      ),
      choice(
        'Repeating another habit',
        'Notice what happened just before the urge. Try a different movement, like stretching your fingers.',
        'Spotting a cue gives you a place to change the routine.',
      ),
    ],
    pause:
      'Notice the urge without judging it. Feel the texture of something nearby.',
    second: 'What were you looking for?',
    options: [
      option(
        'Something to do',
        'Keep a textured object where the habit usually starts. Reach for it when you notice the cue.',
      ),
      option(
        'Relief from tension',
        'Let your shoulders drop. Try a gentle stretch before deciding what to do next.',
      ),
      option(
        'A break',
        'Step away from the task for a drink or a change of view. Give yourself a real pause.',
      ),
      option(
        'I’m not sure',
        'Next time, notice where you are and what you were feeling just before the urge.',
      ),
    ],
    ...grounding,
  },
  rumination: {
    label: 'I’m overthinking',
    question: 'Which thought keeps coming back?',
    choices: [
      choice(
        'Nothing ever goes right',
        'What happened this time? Can you think of one thing that went differently, even once?',
        'Checking broad claims against specific events can give a fairer picture.',
      ),
      choice(
        'I should have done better',
        'Imagine a friend had the same day. Say to yourself what you would say to them.',
        'Taking another perspective can soften a harsh standard.',
      ),
      choice(
        'What if it goes wrong?',
        'Separate what you know from what you predict. Name one other plausible outcome.',
        'A prediction can feel certain even when several outcomes are possible.',
      ),
    ],
    pause:
      'Say “I’m noticing this thought.” Then listen for one sound around you.',
    second: 'Is there anything you can act on?',
    options: [
      option(
        'Yes, right now',
        'Choose one action within your control. Try it once before revisiting the thought.',
      ),
      option(
        'Later',
        'Write down one question and a time to revisit it. Return to what’s in front of you.',
      ),
      option(
        'No, or I’m unsure',
        'Let the question stay open. Notice three colors around you and return to one familiar activity.',
      ),
    ],
    source: 'NHS · Reframing unhelpful thoughts',
    url: 'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/reframing-unhelpful-thoughts/',
  },
  energy: {
    label: 'I’m low on energy',
    question: 'Where do you feel most tired?',
    choices: [
      choice(
        'My body',
        'Check for hunger, thirst or a need to rest. Take care of one need first.',
        'Physical needs can make ordinary tasks feel harder.',
      ),
      choice(
        'My attention',
        'Put decisions aside. Try a familiar action like laying out what you need.',
        'A familiar action asks less of your attention.',
      ),
      choice(
        'My emotional energy',
        'Name the feeling and choose one comforting activity, like listening to a favorite song.',
        'Making space for enjoyment can help balance demanding activities.',
      ),
    ],
    pause:
      'Find a comfortable position. Notice how much effort feels available now.',
    second: 'What can you comfortably give today?',
    options: [
      option(
        'I need rest',
        'Let yourself rest. Move a nonessential task to another day if that helps.',
      ),
      option(
        'A little effort',
        'Choose the easiest useful part and stop while you still have energy left.',
      ),
      option(
        'A short stretch of work',
        'Pick one manageable piece. Pause when it’s done and check how you feel.',
      ),
    ],
    ...activation,
  },
  overwhelm: {
    label: 'I feel overwhelmed',
    question: 'What feels like too much?',
    choices: [
      choice(
        'Too many tasks',
        'Which task would give you the most relief today? Keep that one in view.',
        'A single priority reduces the number of decisions competing for attention.',
      ),
      choice(
        'One huge task',
        'Find one piece you can finish independently, like drafting a single paragraph.',
        'A clear stopping point makes the effort easier to estimate.',
      ),
      choice(
        'Other people’s expectations',
        'Separate what someone asked for from what you assume they expect.',
        'Checking assumptions can reveal room to negotiate.',
      ),
    ],
    pause:
      'Notice three things you see, two sounds and one point of contact with your surroundings.',
    second: 'What could you take off your plate?',
    options: [
      option(
        'Something can wait',
        'Pick a later date for one task and put its materials away.',
      ),
      option(
        'Someone can help',
        'Ask for one concrete thing. “Could you review this paragraph today?”',
      ),
      option(
        'Nothing can move',
        'Check which deadline comes first. If two commitments conflict, tell the people involved early.',
      ),
    ],
    ...grounding,
  },
  focus: {
    label: 'I can’t focus',
    question: 'What pulls your attention away?',
    choices: [
      choice(
        'Notifications or noise',
        'Silence one alert or move to a quieter spot. Keep only the tool you need in view.',
        'Fewer cues mean fewer invitations to switch tasks.',
      ),
      choice(
        'Other thoughts',
        'Jot the thought down in a few words. Point to where you left off.',
        'A written reminder lets you return without having to hold the thought in mind.',
      ),
      choice(
        'I keep switching tasks',
        'Choose one task and name its stopping point. Close one unrelated tab or put one item away.',
        'A clear boundary makes it easier to notice when you drift.',
      ),
    ],
    pause:
      'Find one object near you. Notice its shape, color and texture. Bring your attention back to what you were doing.',
    second: 'What will bring you back if you drift?',
    options: [
      option(
        'A visual marker',
        'Mark the line or item you’re working on. Return to that mark when you notice a distraction.',
      ),
      option(
        'A phrase',
        'Try saying “back to this line” whenever your attention wanders.',
      ),
      option(
        'A change of scene',
        'Move to another seat or turn toward a clear surface. Bring only what you need.',
      ),
    ],
    ...grounding,
  },
  motivation: {
    label: 'I’ve lost motivation',
    question: 'What feels different about this goal?',
    choices: [
      choice(
        'I’ve lost sight of why',
        'Imagine an ordinary day after making progress. Name one difference you would care about.',
        'Connecting effort to a personal value can make it feel worthwhile.',
      ),
      choice(
        'I can’t see progress',
        'Compare something you do now with your first attempt. Look for one change, however small.',
        'Concrete comparisons can reveal gains that are easy to overlook.',
      ),
      choice(
        'It feels like someone else’s goal',
        'Ask yourself what you would choose if nobody were keeping score.',
        'A goal you choose yourself can be easier to sustain.',
      ),
    ],
    pause:
      'Notice one thing around you that matters to you. Take a moment to remember why.',
    second: 'What do you want to do with this goal?',
    options: [
      option(
        'Keep going',
        'What would bring you closer to what matters today? If it’s connection, try sending a friend a message.',
      ),
      option(
        'Change the approach',
        'Keep the part you care about and try a different route, like walking with a friend instead of going to the gym.',
      ),
      option(
        'Let it go for now',
        'Name one thing you learned and what you want to make room for instead.',
      ),
    ],
    ...grounding,
  },
}

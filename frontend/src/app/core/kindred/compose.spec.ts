import {
  LIMITS,
  countWords,
  guessKind,
  guessTopic,
  readTone,
  splitQuestion,
  titleFromText,
  validateCompose,
} from './compose';

describe('compose helpers', () => {
  describe('guessKind', () => {
    it('defaults to a kind note', () => {
      expect(guessKind('')).toBe('note');
      expect(guessKind('You are doing better than you think.')).toBe('note');
    });

    it('treats questions as "ask the world"', () => {
      expect(guessKind('Is it normal to feel lost in your twenties?')).toBe('question');
    });

    it('treats feelings as a kindness request', () => {
      expect(guessKind('I feel really overwhelmed this week')).toBe('request');
    });

    it('treats long text as a letter', () => {
      expect(guessKind('Today '.repeat(40))).toBe('letter');
    });
  });

  it('guesses a question topic with a sensible fallback', () => {
    expect(guessTopic('Should I quit my job?')).toBe('CAREER');
    expect(guessTopic('What festival do you love most?')).toBe('CULTURE');
    expect(guessTopic('How do I become more patient?')).toBe('PERSONAL_DEVELOPMENT');
  });

  describe('readTone', () => {
    it('flags harsh words', () => {
      const tone = readTone('You are so stupid');
      expect(tone.harsh).toBe('stupid');
      expect(tone.score).toBeLessThan(0.2);
    });

    it('scores warm text higher than neutral text', () => {
      expect(readTone('I hope you rest, you are brave and I am proud of you').score).toBeGreaterThan(
        readTone('The bus came at six').score,
      );
    });

    it('handles empty text', () => {
      expect(readTone('   ').score).toBe(0);
    });
  });

  it('counts words across any whitespace', () => {
    expect(countWords('  one two\nthree\tfour ')).toBe(4);
    expect(countWords('')).toBe(0);
  });

  describe('titleFromText', () => {
    it('uses the first sentence without trailing punctuation', () => {
      expect(titleFromText('The bus waited for me. Then it rained.')).toBe('The bus waited for me');
    });

    it('trims long sentences on a word boundary', () => {
      const title = titleFromText('word '.repeat(40), 30);
      expect(title.endsWith('…')).toBeTrue();
      expect(title.length).toBeLessThanOrEqual(31);
    });
  });

  describe('splitQuestion', () => {
    it('adds a question mark to short questions', () => {
      expect(splitQuestion('What makes a city feel like home')).toEqual({ title: 'What makes a city feel like home?' });
    });

    it('splits long text into a question title and context', () => {
      const context = 'I moved recently and everything feels unfamiliar. '.repeat(4);
      const result = splitQuestion(`${context}How did you make friends after moving?`);
      expect(result.title).toBe('How did you make friends after moving?');
      expect(result.context?.length).toBeGreaterThan(0);
      expect(result.context!.length).toBeLessThanOrEqual(LIMITS.questionContext.max);
    });
  });

  describe('validateCompose', () => {
    it('requires a minimum note length', () => {
      expect(validateCompose('note', 'hi', null)).not.toBeNull();
      expect(validateCompose('note', 'You matter to someone.', null)).toBeNull();
    });

    it('requires a few sentences and a stamp for letters', () => {
      const text = 'Today a stranger held the door and smiled at me. It helped more than they know.';
      expect(validateCompose('letter', 'Too short', 'GRATITUDE')).not.toBeNull();
      expect(validateCompose('letter', text, null)).toContain('stamp');
      expect(validateCompose('letter', text, 'GRATITUDE')).toBeNull();
    });

    it('requires a category and a short note for kindness requests', () => {
      expect(validateCompose('request', 'Rough day', null)).not.toBeNull();
      expect(validateCompose('request', 'x'.repeat(LIMITS.kindnessNote.max + 1), 'DIFFICULT_DAY')).not.toBeNull();
      expect(validateCompose('request', 'Rough day', 'DIFFICULT_DAY')).toBeNull();
    });

    it('requires a full question', () => {
      expect(validateCompose('question', 'Why', null)).not.toBeNull();
      expect(validateCompose('question', 'What does home mean to you?', null)).toBeNull();
    });

    it('blocks harsh drafts of every kind', () => {
      expect(validateCompose('note', 'Shut up and listen to me now', null)).toContain('gentle');
    });
  });
});

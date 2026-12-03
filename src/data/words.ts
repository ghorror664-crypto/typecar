import type { Difficulty, Language } from '../types/game'

const WORDS: Record<Language, string[]> = {
  en: 'the of and time people world house water light right think great small about place never night every under again while might ocean silver rocket keyboard faster champion racing finish engine corner traffic summer window garden market pencil'.split(
    ' ',
  ),
  uz: 'men sen biz kitob maktab shahar tez yozish uy suv yorug yaxshi katta kichik kun tun doim yana poyga mashina klaviatura g‘alaba do‘st vaqt dunyo odam ona vatan bahor yoz kuz qish'.split(
    ' ',
  ),
  ru: 'мир дом вода свет время люди город быстро писать клавиатура гонка машина победа друг ночь день всегда снова право думать место книга школа весна лето осень зима'.split(
    ' ',
  ),
}

export function generateText(
  count: number,
  language: Language,
  difficulty: Difficulty,
): string {
  const words = WORDS[language].filter(
    (word) => difficulty !== 'easy' || word.length <= 5,
  )

  return Array.from({ length: count }, () => {
    let word = words[Math.floor(Math.random() * words.length)]
    if (difficulty === 'hard') {
      if (Math.random() < 0.3) {
        word = word[0].toLocaleUpperCase() + word.slice(1)
      }
      if (Math.random() < 0.2) {
        word += [',', '.', ';'][Math.floor(Math.random() * 3)]
      }
    }
    return word
  }).join(' ')
}

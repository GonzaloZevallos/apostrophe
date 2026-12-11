import { describe, expect, it } from 'vitest'
import { answerTarget, judgeAnswers, type AnswerFact, type ContainerMarker } from './answers.ts'
import { TARGET_MAX_LENGTH } from './violation.ts'

const CELL = { screen: 'VentaBorrar', size: '375x812', theme: 'claro' } as const

describe('judgeAnswers', () => {
  it('gives no violation for an answer whose centre hits itself', () => {
    expect(judgeAnswers([{ target: 'alertdialog › Sí', centreHit: 'self' }], CELL)).toEqual([])
  })

  it.each(['other', 'none'] as const)('gives one violation for a centre hit of %s', (centreHit) => {
    expect(judgeAnswers([{ target: 'dialog › Sí', centreHit }], CELL)).toEqual([
      { ...CELL, rule: 'answer-covered', target: 'dialog › Sí' },
    ])
  })

  it('numbers two facts that share a target [1] and [2]', () => {
    const facts: AnswerFact[] = [
      { target: 'sheet › No', centreHit: 'other' },
      { target: 'sheet › No', centreHit: 'none' },
    ]
    expect(judgeAnswers(facts, CELL).map((v) => v.target)).toEqual(['sheet › No[1]', 'sheet › No[2]'])
  })

  it('numbers two targets that differ only after the maximum length [1] and [2]', () => {
    const head = 'x'.repeat(TARGET_MAX_LENGTH)
    const facts: AnswerFact[] = [
      { target: `${head}a`, centreHit: 'other' },
      { target: `${head}b`, centreHit: 'other' },
    ]
    expect(judgeAnswers(facts, CELL).map((v) => v.target)).toEqual([`${head}[1]`, `${head}[2]`])
  })

  it('leaves no ordinal on the lone violation among self, other, self', () => {
    const facts: AnswerFact[] = [
      { target: 'a › Sí', centreHit: 'self' },
      { target: 'a › Sí', centreHit: 'other' },
      { target: 'a › Sí', centreHit: 'self' },
    ]
    expect(judgeAnswers(facts, CELL).map((v) => v.target)).toEqual(['a › Sí'])
  })
})

describe('answerTarget', () => {
  it('uses the container name when there is one', () => {
    expect(answerTarget({ name: 'Borrar venta', marker: 'alertdialog' }, ' Sí ')).toBe('Borrar venta › Sí')
  })

  it.each<ContainerMarker>(['alertdialog', 'dialog', 'sheet', 'answers'])(
    'falls back to the %s marker for an empty or blank name',
    (marker) => {
      expect(answerTarget({ name: '', marker }, 'No')).toBe(`${marker} › No`)
      expect(answerTarget({ name: '  ', marker }, 'No')).toBe(`${marker} › No`)
    },
  )
})

/**
 * `PriceFields`: the amount fields of a price entry, under the pricing switches. The list
 * price always; the bulk price and its minimum while Precio por cantidad is on; "Precio VIP"
 * while Clientes VIP is on. It is controlled: its host holds the values and the errors, and
 * decides when and where they are sent. Which field a refusal code is about lives in
 * `priceFieldRules.ts`, so a second host maps a refusal to a field without restating any rule.
 */

import type { TFunction } from 'i18next'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import MoneyInput from '../../components/MoneyInput'
import { useMoney } from '../../format/moneyContext'
import { inputModeFor } from '../../format/quantity'
import type { PricingSettings } from '../../api/pricingSettings'
import { UNIT_TEXT } from '../../copy/units'
import type { Unit } from '../../domain/units'
import { ariaOf, fieldIds, type FieldAria } from './fieldIds'
import type { PriceErrors, PriceValues } from './priceFieldRules'
import { PRICE_DISCOUNT_HELP, PRICE_FROM_GRAMS_HELP, PRICE_PER_GRAM_HELP, VARIETIES_TEXT } from '../../copy/varieties'
import { COMMON_TEXT } from '../../copy/common'

export function FieldError({ message, id }: { message: string | undefined; id?: string }) {
  if (message === undefined) return null
  return (
    <span id={id} className="campo__error" role="alert">
      {message}
    </span>
  )
}

interface AmountInputProps {
  className: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  aria: FieldAria
}

/**
 * An amount input with the business's symbol before it. The sign is drawn, not typed: it is hidden from the
 * accessible name and never part of the value, so a fill and a payload see digits only.
 */
function AmountInput({ className, value, onChange, required, aria }: AmountInputProps) {
  const { symbol } = useMoney().format
  return (
    <span className="campo__monto">
      <span className="campo__prefijo" aria-hidden="true">{symbol}</span>
      <MoneyInput
        className={className}
        value={value}
        onChange={onChange}
        required={required}
        {...aria}
      />
    </span>
  )
}

/** What the fields say and ask for in one Unit; a help line that is `undefined` is not drawn. */
interface UnitFields {
  listHelp: string | undefined
  minimumLabel: string
  minimumHelp: string | undefined
  inputMode: 'numeric' | 'decimal'
}

/** The one place that tells the Units apart for what is drawn. */
function unitFields(t: TFunction, unit: Unit | null): UnitFields {
  if (unit === 'gram') {
    return {
      listHelp: PRICE_PER_GRAM_HELP,
      minimumLabel: VARIETIES_TEXT.minimoEnGramos,
      minimumHelp: PRICE_FROM_GRAMS_HELP,
      inputMode: 'decimal',
    }
  }
  if (unit === null) {
    return {
      listHelp: undefined,
      minimumLabel: t('products:priceForm.bulkMinimumLabelNoUnit'),
      minimumHelp: undefined,
      inputMode: 'decimal',
    }
  }
  const words = UNIT_TEXT[unit]
  return {
    listHelp: t('products:priceForm.listPriceHelp', { name: words.nameLower() }),
    minimumLabel: t('products:priceForm.bulkMinimumLabel', { name: words.abbr() }),
    minimumHelp: t('products:priceForm.bulkMinimumHelp', { unitPluralLower: words.plural() }),
    inputMode: inputModeFor(unit),
  }
}

export interface PriceFieldsProps {
  /** The switches in force: a rule that is off has no field. */
  settings: PricingSettings
  /** The Product's Unit, `null` when it is missing or unknown: the texts and keyboard follow it. */
  unit: Unit | null
  values: PriceValues
  errors: PriceErrors
  onChange: (field: keyof PriceValues, value: string) => void
  /**
   * Each control is named by its own label span and described by its help and error, so a typed
   * `fill` by that word alone finds it (the screen-images rows). Off, the wrapping `<label>`
   * names the control with its help text, as the price form's phone-check findings are listed.
   */
  ownLabels?: boolean
}

export default function PriceFields({ settings, unit, values, errors, onChange, ownLabels = false }: PriceFieldsProps) {
  const { t } = useTranslation()
  const texts = unitFields(t, unit)
  const base = useId()
  const list = fieldIds(`${base}-lista`)
  const bulk = fieldIds(`${base}-mayor`)
  const minimum = fieldIds(`${base}-minimo`)
  const vip = fieldIds(`${base}-vip`)
  return (
    <>
      <label className="campo">
        <span id={list.label} className="campo__rotulo">{VARIETIES_TEXT.precioDeLista}</span>
        <AmountInput
          className="campo__input campo__input--monto"
          value={values.listPrice}
          onChange={(value) => onChange('listPrice', value)}
          required
          aria={ariaOf(ownLabels, { ...list, help: texts.listHelp === undefined ? undefined : list.help }, errors.listPrice)}
        />
        {texts.listHelp !== undefined && (
          <span id={list.help} className="campo__ayuda" data-copy="help">{texts.listHelp}</span>
        )}
        <FieldError id={list.error} message={errors.listPrice} />
      </label>
      {settings.is_bulk_pricing && (
        <>
          <label className="campo">
            <span id={bulk.label} className="campo__rotulo">{COMMON_TEXT.bulkPrice}</span>
            <AmountInput
              className="campo__input"
              value={values.bulkPrice}
              onChange={(value) => onChange('bulkPrice', value)}
              aria={ariaOf(ownLabels, bulk, errors.bulkPrice)}
            />
            <span id={bulk.help} className="campo__ayuda" data-copy="help">{PRICE_DISCOUNT_HELP}</span>
            <FieldError id={bulk.error} message={errors.bulkPrice} />
          </label>
          <label className="campo">
            <span id={minimum.label} className="campo__rotulo">{texts.minimumLabel}</span>
            <input
              className="campo__input"
              inputMode={texts.inputMode}
              value={values.bulkMinimum}
              onChange={(event) => onChange('bulkMinimum', event.target.value)}
              {...ariaOf(ownLabels, { ...minimum, help: texts.minimumHelp === undefined ? undefined : minimum.help }, errors.bulkMinimum)}
            />
            {texts.minimumHelp !== undefined && (
              <span id={minimum.help} className="campo__ayuda" data-copy="help">{texts.minimumHelp}</span>
            )}
            <FieldError id={minimum.error} message={errors.bulkMinimum} />
          </label>
        </>
      )}
      {settings.is_vip_customers && (
        <label className="campo">
          <span id={vip.label} className="campo__rotulo">{VARIETIES_TEXT.precioVip}</span>
          <AmountInput
            className="campo__input"
            value={values.vipPrice}
            onChange={(value) => onChange('vipPrice', value)}
            aria={ariaOf(ownLabels, vip, errors.vipPrice)}
          />
          <span id={vip.help} className="campo__ayuda" data-copy="help">{PRICE_DISCOUNT_HELP}</span>
          <FieldError id={vip.error} message={errors.vipPrice} />
        </label>
      )}
    </>
  )
}

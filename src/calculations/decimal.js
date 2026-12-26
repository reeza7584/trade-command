import { ValidationError } from './errors.js';

export const ZERO = Object.freeze({ numerator: 0n, denominator: 1n });
export const ONE = Object.freeze({ numerator: 1n, denominator: 1n });

function absoluteBigInt(value) {
  return value < 0n ? -value : value;
}

function greatestCommonDivisor(first, second) {
  let a = absoluteBigInt(first);
  let b = absoluteBigInt(second);
  while (b !== 0n) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }
  return a === 0n ? 1n : a;
}

export function createRational(numerator, denominator = 1n) {
  if (typeof numerator !== 'bigint' || typeof denominator !== 'bigint') {
    throw new TypeError('Rational values require BigInt numerator and denominator.');
  }
  if (denominator === 0n) {
    throw new ValidationError('value', 'Division by zero is not allowed.');
  }

  let normalizedNumerator = numerator;
  let normalizedDenominator = denominator;
  if (normalizedDenominator < 0n) {
    normalizedNumerator = -normalizedNumerator;
    normalizedDenominator = -normalizedDenominator;
  }

  if (normalizedNumerator === 0n) {
    return ZERO;
  }

  const divisor = greatestCommonDivisor(normalizedNumerator, normalizedDenominator);
  return {
    numerator: normalizedNumerator / divisor,
    denominator: normalizedDenominator / divisor,
  };
}

export function rationalFromInteger(value) {
  if (typeof value === 'bigint') {
    return createRational(value, 1n);
  }
  if (!Number.isSafeInteger(value)) {
    throw new TypeError('Integer rational inputs must be safe integers or BigInt.');
  }
  return createRational(BigInt(value), 1n);
}

export function parseDecimalString(
  input,
  field = 'value',
  { allowNegative = false, allowZero = true } = {},
) {
  if (typeof input !== 'string') {
    throw new ValidationError(
      field,
      'Value must be entered as a decimal string (for example 1.0850).',
    );
  }

  const text = input.trim();
  if (text.length === 0) {
    throw new ValidationError(field, 'Enter a value.');
  }

  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) {
    throw new ValidationError(
      field,
      'Use digits with an optional decimal point (no exponents or symbols).',
    );
  }

  const negative = match[1] === '-';
  if (negative && !allowNegative) {
    throw new ValidationError(field, 'Value cannot be negative.');
  }

  const fraction = match[3] ?? '';
  const scale = fraction.length;
  const denominator = 10n ** BigInt(scale);
  let numerator = BigInt(match[2]) * denominator;
  if (fraction.length > 0) {
    numerator += BigInt(fraction);
  }
  if (negative) {
    numerator = -numerator;
  }

  if (!allowZero && numerator === 0n) {
    throw new ValidationError(field, 'Value must be greater than zero.');
  }

  return createRational(numerator, denominator);
}

export function isZero(value) {
  return value.numerator === 0n;
}

export function isPositive(value) {
  return value.numerator > 0n;
}

export function isNegative(value) {
  return value.numerator < 0n;
}

export function compareRationals(first, second) {
  const difference =
    first.numerator * second.denominator - second.numerator * first.denominator;
  if (difference === 0n) {
    return 0;
  }
  return difference < 0n ? -1 : 1;
}

export function equalRationals(first, second) {
  return compareRationals(first, second) === 0;
}

export function addRationals(first, second) {
  return createRational(
    first.numerator * second.denominator + second.numerator * first.denominator,
    first.denominator * second.denominator,
  );
}

export function subtractRationals(first, second) {
  return createRational(
    first.numerator * second.denominator - second.numerator * first.denominator,
    first.denominator * second.denominator,
  );
}

export function multiplyRationals(first, second) {
  return createRational(
    first.numerator * second.numerator,
    first.denominator * second.denominator,
  );
}

export function divideRationals(first, second) {
  if (isZero(second)) {
    throw new ValidationError('value', 'Division by zero is not allowed.');
  }
  return createRational(
    first.numerator * second.denominator,
    first.denominator * second.numerator,
  );
}

export function negateRational(value) {
  return createRational(-value.numerator, value.denominator);
}

export function absoluteRational(value) {
  return value.numerator < 0n
    ? createRational(-value.numerator, value.denominator)
    : value;
}

/**
 * Rounds a rational to a fixed number of decimal places and returns the scaled
 * BigInt value (for example cents when decimals = 2). Half-up rounding rounds
 * ties away from zero; floor/ceil always round toward negative/positive
 * infinity.
 */
export function roundRationalToScaledInteger(
  value,
  decimals,
  { mode = 'halfUp' } = {},
) {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) {
    throw new TypeError('Decimal places must be an integer between 0 and 18.');
  }
  if (!['halfUp', 'floor', 'ceil'].includes(mode)) {
    throw new TypeError('Rounding mode must be halfUp, floor, or ceil.');
  }

  const factor = 10n ** BigInt(decimals);
  const scaledNumerator = value.numerator * factor;
  let quotient = scaledNumerator / value.denominator;
  const remainder = scaledNumerator % value.denominator;

  if (remainder !== 0n) {
    if (mode === 'floor' && remainder < 0n) {
      quotient -= 1n;
    } else if (mode === 'ceil' && remainder > 0n) {
      quotient += 1n;
    } else if (mode === 'halfUp') {
      const absoluteRemainder = absoluteBigInt(remainder);
      if (absoluteRemainder * 2n >= value.denominator) {
        quotient += value.numerator >= 0n ? 1n : -1n;
      }
    }
  }

  return quotient;
}

export function floorRationalToDecimalPlaces(value, decimals) {
  const scaled = roundRationalToScaledInteger(value, decimals, {
    mode: 'floor',
  });
  return createRational(scaled, 10n ** BigInt(decimals));
}

export function ceilRationalToDecimalPlaces(value, decimals) {
  const scaled = roundRationalToScaledInteger(value, decimals, {
    mode: 'ceil',
  });
  return createRational(scaled, 10n ** BigInt(decimals));
}

export function isIntegerRational(value) {
  return value.denominator === 1n;
}

export function formatScaledInteger(scaledValue, decimals) {
  if (!Number.isInteger(decimals) || decimals < 0) {
    throw new TypeError('Decimal places must be a non-negative integer.');
  }
  const negative = scaledValue < 0n;
  const absolute = absoluteBigInt(scaledValue);
  if (decimals === 0) {
    return `${negative ? '-' : ''}${absolute.toString()}`;
  }
  const factor = 10n ** BigInt(decimals);
  const whole = absolute / factor;
  const fraction = (absolute % factor).toString().padStart(decimals, '0');
  return `${negative ? '-' : ''}${whole.toString()}.${fraction}`;
}

export function formatRational(value, decimals, options = {}) {
  return formatScaledInteger(
    roundRationalToScaledInteger(value, decimals, options),
    decimals,
  );
}

export function formatRationalCompact(value, maxDecimals = 4, minDecimals = 2) {
  const fixed = formatRational(value, maxDecimals);
  if (maxDecimals <= minDecimals) {
    return fixed;
  }
  const [whole, fraction = ''] = fixed.split('.');
  let trimmed = fraction.replace(/0+$/, '');
  if (trimmed.length < minDecimals) {
    trimmed = fraction.slice(0, minDecimals).padEnd(minDecimals, '0');
  }
  return trimmed.length > 0 ? `${whole}.${trimmed}` : whole;
}

export function countDecimalPlaces(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const text = value.trim();
  const match = /^[+-]?\d+(?:\.(\d+))?$/.exec(text);
  if (!match) {
    return null;
  }
  return match[1]?.length ?? 0;
}

/**
 * Rounds a non-negative rational DOWN to the nearest multiple of step.
 */
export function floorToStep(value, step) {
  if (isNegative(value) || isZero(step) || isNegative(step)) {
    throw new ValidationError(
      'value',
      'Step rounding requires a non-negative value and a positive step.',
    );
  }
  const quotient =
    (value.numerator * step.denominator) /
    (value.denominator * step.numerator);
  return multiplyRationals(createRational(quotient, 1n), step);
}

export function rationalToNumber(value) {
  return Number(value.numerator) / Number(value.denominator);
}

// The SPARK HTTP function serves the pilot only for verified Thalassa stewards.
// An explicit zero disables it without changing authentication or assignments.
export function livingEnabled() {
  return process.env.LIVING_THALASSA === undefined
    ? process.env.FUNCTION_TARGET === 'api'
    : process.env.LIVING_THALASSA === '1';
}

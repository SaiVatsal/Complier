export const languages = {
  javascript: { name: 'JavaScript', ext: 'js', runtime: 'QuickJS' },
  python: { name: 'Python', ext: 'py', runtime: 'CPython 3.12' },
  typescript: { name: 'TypeScript', ext: 'ts', runtime: 'Sucrase + QuickJS' },
  lua: { name: 'Lua', ext: 'lua', runtime: 'Lua 5.4' }
}

export const examples = [
  ['Fibonacci sequence', 'Print the first 10 Fibonacci numbers'],
  ['Prime numbers', 'List primes up to 50'],
  ['Factorial', 'Calculate the factorial of 8'],
  ['Sort a list', 'Sort the numbers 42, 7, -3, 21, 13'],
  ['Sum a range', 'Sum 1 to 100'],
  ['Hello world', 'Print Hello World']
]

export function generate(language, prompt) {
  if (!Object.hasOwn(languages, language)) throw new Error('Unsupported language.')
  const nums = (prompt.match(/-?\d+/g) || []).map(Number)
  const n = nums[0] ?? 10
  const ts = language === 'typescript'
  const pick = (js, py, lua) => language === 'python' ? py : language === 'lua' ? lua : js
  function check(condition, message) {
    if (!condition) throw new Error(message)
  }
  check(!/\d\.\d/.test(prompt) && nums.every(Number.isSafeInteger), 'Use whole numbers in offline examples.')
  if (/fibonacci/i.test(prompt)) {
    check(n > 0 && n <= 79, 'Choose between 1 and 79 Fibonacci numbers.')
    return pick(`const count${ts ? ': number' : ''} = ${n}
const sequence${ts ? ': number[]' : ''} = []
let a = 0, b = 1

for (let i = 0; i < count; i++) {
  sequence.push(a)
  const next = a + b
  a = b
  b = next
}

console.log(sequence.join(" "))`, `count = ${n}
sequence = []
a, b = 0, 1

for _ in range(count):
    sequence.append(a)
    a, b = b, a + b

print(*sequence)`, `local sequence = {}
local a, b = 0, 1

for i = 1, ${n} do
  sequence[i] = a
  a, b = b, a + b
end

print(table.concat(sequence, " "))`)
  }
  if (/factorial/i.test(prompt)) {
    check(n >= 0 && n <= 18, 'Choose a factorial from 0 to 18.')
    return pick(`let result${ts ? ': number' : ''} = 1
for (let i = 2; i <= ${n}; i++) {
  result *= i
}
console.log(result)`, `result = 1
for i in range(2, ${n + 1}):
    result *= i
print(result)`, `local result = 1
for i = 2, ${n} do
  result = result * i
end
print(result)`)
  }
  if (/prime/i.test(prompt)) {
    check(n >= 2 && n <= 10000, 'Choose a prime number limit from 2 to 10,000.')
    return pick(`const primes${ts ? ': number[]' : ''} = []
for (let n = 2; n <= ${n}; n++) {
  let prime = true
  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) {
      prime = false
      break
    }
  }
  if (prime) primes.push(n)
}
console.log(primes.join(" "))`, `primes = []
for n in range(2, ${n + 1}):
    if all(n % i for i in range(2, int(n ** 0.5) + 1)):
        primes.append(n)
print(*primes)`, `local primes = {}
for n = 2, ${n} do
  local prime = true
  for i = 2, math.sqrt(n) do
    if n % i == 0 then
      prime = false
      break
    end
  end
  if prime then table.insert(primes, n) end
end
print(table.concat(primes, " "))`)
  }
  if (/sort/i.test(prompt)) {
    check(nums.length > 0, 'Include the integers to sort.')
    const values = nums.join(', ')
    return pick(`const numbers${ts ? ': number[]' : ''} = [${values}]
numbers.sort((a, b) => a - b)
console.log(numbers.join(" "))`, `numbers = [${values}]
print(*sorted(numbers))`, `local numbers = {${values}}
table.sort(numbers)
print(table.concat(numbers, " "))`)
  }
  if (/sum/i.test(prompt)) {
    const [a,b] = nums.length === 2 ? nums : [1,n]
    check(nums.length <= 2 && b >= a && b-a <= 100000 && Math.max(Math.abs(a),Math.abs(b)) <= 1e9,
      'Choose an ascending range of up to 100,001 small integers.')
    return pick(`let sum${ts ? ': number' : ''} = 0
for (let i = ${a}; i <= ${b}; i++) {
  sum += i
}
console.log(sum)`, `print(sum(range(${a}, ${b+1})))`, `local total = 0
for i = ${a}, ${b} do
  total = total + i
end
print(total)`)
  }
  if (/hello[ ,]+world/i.test(prompt))
    return pick('console.log("Hello World")', 'print("Hello World")', 'print("Hello World")')
  throw new Error('Choose an offline example or connect an AI server in Settings.')
}

export async function boundedJSON(response) {
  const reader = response.body?.getReader()
  if (!reader) throw new Error('Empty server response.')
  const decoder = new TextDecoder()
  let total = 0
  let result = ''
  while (true) {
    const {value,done} = await reader.read()
    if (done) return JSON.parse(result + decoder.decode())
    total += value.byteLength
    if (total > 131072) {
      await reader.cancel()
      throw new Error('Server response exceeds 128 KiB.')
    }
    result += decoder.decode(value,{stream:true})
  }
}

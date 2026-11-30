export function validateChartFilename(value: string, extensionPattern: RegExp): string | null {
  const filename = value.trim()
  if (!filename.replace(extensionPattern, '').trim()) return 'ファイル名を入力してください。'
  if (/[<>:"/\\|?*\u0000-\u001f]/.test(filename)) return 'ファイル名に使えない文字が含まれています。'
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(filename)) return 'このファイル名は使用できません。別の名前を入力してください。'
  return null
}

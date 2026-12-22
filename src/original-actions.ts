import { WHALE_CLIPS } from './whale-catalog.ts'

export const sisters = new Set(['gemini','kimi','chatgpt','claude','claude-fish','claude-opus','grok','qwen','qwq','glm','doubao','yuanbao','nvidia','copilot','minimax','ernie'])
export const sisterClips: Record<string, string[]> = {
  工作: ['轻快小跑','认真写代码','钻文件夹探头','东张西望','敲敲玻璃求关注','委屈叹气冒汗'],
  互动: ['点击回应-元气挥手','点击回应-开心跃动','被鼠标拖拽悬空反馈','招牌特技-个人秀'],
  休息: ['待机呼吸休闲','坐姿悠闲晃脚','悠闲小憩摸鱼','抱云朵小憩','睡觉-开始','睡觉-循环','睡觉-起来'],
}
export function originalActions(id: string): { label: string; names: string[] }[] {
  const library = id === 'whale-fish' ? WHALE_CLIPS : sisters.has(id) ? sisterClips : {}
  return Object.entries(library as Record<string, string[]>).map(([label, names]) => ({ label, names }))
}

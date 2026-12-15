/** Pass the comparable rows of one skill, after applying the output and enemy filters.
 * Split one skill equally across its original stages, then across variants of each stage.
 * Returning integer denominators also keeps fractional votes exact at histogram edges. */
export function getStageWeightDenominators(stages: readonly { stageGroupKey?: string }[]): number[] {
  const sizes = new Map<string, number>()
  let groups = 0
  for (const { stageGroupKey } of stages) {
    if (stageGroupKey === undefined) groups++
    else sizes.set(stageGroupKey, (sizes.get(stageGroupKey) ?? 0) + 1)
  }
  groups += sizes.size
  return stages.map(({ stageGroupKey }) => groups * (stageGroupKey === undefined ? 1 : sizes.get(stageGroupKey)!))
}

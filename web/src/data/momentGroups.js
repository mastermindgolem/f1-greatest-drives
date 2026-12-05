export function momentGroups(moments) {
  const groups = []

  moments.forEach((moment, index) => {
    const last = groups.at(-1)

    if (last && moments[last[0]].lap === moment.lap) last.push(index)
    else groups.push([index])
  })

  return groups
}

export function sameGroup(moments, a, b) {
  return moments[a] !== undefined
    && moments[b] !== undefined
    && moments[a].lap === moments[b].lap
}

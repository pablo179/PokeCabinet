// Se preservan el análisis local, las reimpresiones y las consultas de la versión estable.
export function connectDeck(source: string) {
  const original = source.replaceAll('\r\n', '\n')
  const start = original.indexOf('  container.innerHTML=')
  const end = original.indexOf('  async function run(force)', start)
  if (start < 0 || end < 0) throw Error('Revisa la integración del informe de mazo')
  return (
    original.slice(0, start) +
    `
  function paint(){FB.views.deck(container,{report:analyze(g,items),format})}
  paint()
  const button=$('runReview'),progress=$('reviewProgress')
` +
    original
      .slice(end)
      .replace('paint();run(false)', 'run(false)')
      .replace(
        'queue.length+pending.length-size+pending.length-size',
        'queue.length+pending.length-size',
      )
  )
}

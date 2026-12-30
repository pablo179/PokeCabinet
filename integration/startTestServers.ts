export default async function startTestServers() {
  const { createServer, preview } = await import('vite')
  const dev = await createServer({ server: { port: 5193 } })
  try {
    await dev.listen()
    const compiled = await preview({ mode: 'pilot', preview: { port: 4193 } })
    return async () => {
      await compiled.close()
      await dev.close()
    }
  } catch (err) {
    await dev.close()
    throw err
  }
}

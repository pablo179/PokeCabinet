export default async function startExamples() {
  const { createServer } = await import('vite')
  const server = await createServer({ mode: 'examples', server: { port: 5175 } })
  await server.listen()
  return async () => {
    await server.close()
  }
}

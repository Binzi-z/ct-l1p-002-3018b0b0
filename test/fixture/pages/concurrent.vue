<template>
  <div>
    <div id="session-a">{{ sessionA }}</div>
    <div id="session-b">{{ sessionB }}</div>
  </div>
</template>

<script>
export default {
  async asyncData ({ app }) {
    // Set header on the main instance
    app.$axios.setHeader('SessionId', 'userA')

    // Create a sub-instance with its own header
    const instanceB = app.$axios.create()
    instanceB.setHeader('SessionId', 'userB')

    // Fire both requests concurrently — headers must NOT cross-contaminate
    const [resA, resB] = await Promise.all([
      app.$axios.$get('/session'),
      instanceB.$get('/session')
    ])

    return {
      sessionA: resA.sessionId,
      sessionB: resB.sessionId
    }
  }
}
</script>

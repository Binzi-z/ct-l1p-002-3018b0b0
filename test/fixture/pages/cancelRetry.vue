<template>
  <div>
    <div id="cancelled">{{ cancelled }}</div>
    <div id="retry-session">{{ retrySession }}</div>
  </div>
</template>

<script>
export default {
  async asyncData ({ app }) {
    // 1. Cancel a request
    const source = app.$axios.CancelToken.source()
    let cancelled = false

    const cancelPromise = app.$axios.$get('/echo?delay=5000', {
      cancelToken: source.token
    }).catch((err) => {
      if (app.$axios.isCancel(err)) {
        cancelled = true
      }
    })

    // Cancel after a short delay
    setTimeout(() => source.cancel(), 50)
    await cancelPromise

    // 2. After cancellation, make a new request with a header
    //    The previous cancellation must not affect the new request.
    app.$axios.setHeader('SessionId', 'after-cancel')
    const res = await app.$axios.$get('/session')

    return {
      cancelled,
      retrySession: res.sessionId
    }
  }
}
</script>

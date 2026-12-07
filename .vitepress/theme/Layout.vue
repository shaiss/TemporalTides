<script setup>
import DefaultTheme from 'vitepress/theme'
import AnalyticsPrivacy from './AnalyticsPrivacy.vue'

const Layout = DefaultTheme.Layout
const showAnalyticsPrivacy = __VERCEL_ANALYTICS__
</script>

<template>
  <Layout>
    <template #layout-bottom>
      <AnalyticsPrivacy v-if="showAnalyticsPrivacy" />
    </template>
  </Layout>
</template>
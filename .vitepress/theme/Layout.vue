<script setup>
import DefaultTheme from 'vitepress/theme'
import AnalyticsPrivacy from './AnalyticsPrivacy.vue'

const Layout = DefaultTheme.Layout
</script>

<template>
  <Layout>
    <template #layout-bottom>
      <AnalyticsPrivacy />
    </template>
  </Layout>
</template>
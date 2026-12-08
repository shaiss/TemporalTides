// Custom theme extending the default VitePress theme
import DefaultTheme from 'vitepress/theme'
import './custom.css'
import { inject } from '@vercel/analytics'

export default {
  extends: DefaultTheme,
  enhanceApp({ app, router, siteData }) {
    // Inject Vercel Analytics script
    if (typeof window !== 'undefined') {
      inject()
    }
  }
}

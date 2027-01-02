import './App.css'
import { useMemo, useSyncExternalStore } from 'react'
import { Outlet, Routes, Route, useLocation } from 'react-router-dom'
import Home from './pages/Home'
import Services from './pages/Services'
import Contact from './pages/Contact'
import ServicesLayout from './layouts/ServicesLayout'
import ProductsLayout from './layouts/ProductsLayout'
import AIAddonServices from './pages/AIAddonServices'
import AIAgentTalkTime from './pages/AIAgentTalkTime'
import AIBusinessAutomation from './pages/AIBusinessAutomation'
import AIBusinessPromotion from './pages/AIBusinessPromotion'
import AIAutomatedChatbot from './pages/AIAutomatedChatbot'
import IndustrySpecificAI from './pages/IndustrySpecificAI'
import IndustryDetailPage from './pages/IndustryDetailPage'
import IndustryCheckoutPage from './pages/IndustryCheckoutPage'
import FunnelBuilder from './pages/FunnelBuilder'
import EDCRM from './pages/EDCRM'
import AIBuilder from './pages/AIBuilder'
import PrivacyPolicy from './pages/PrivacyPolicy'
import TermsAndConditions from './pages/TermsAndConditions'
import ScrollToTop from './components/ScrollToTop'
import RememberLinkCodes from './components/RememberLinkCodes'
import PaymentModal from './components/PaymentModal'
import LoginRedirect from './pages/LoginRedirect'
import About from './pages/About'
import Seo from './components/Seo'
import AITools from './pages/AITools'
import DigitalMarketingSolutions from './pages/DigitalMarketingSolutions'
import AICustomerEngagementSolutions from './pages/AICustomerEngagementSolutions'
import AIBusinessAutomationSolutions from './pages/AIBusinessAutomationSolutions'
import OurPresence from './pages/OurPresence'
import NotFound from './pages/NotFound'
import { RegionContext } from './context/RegionContext'
import { defaultRegion, PRESENCE_PATH, readAddress } from './data/regions'
import { pagePaths } from './data/seo'
import { industries } from './data/industries'
import { industryPaymentPath } from './utils/industryQuote'

const noUpdates = () => () => {}

/**
 * Every regional website has the same pages, so the routes below are written once, without a region:
 * for /india/contact they see /contact, and RegionContext says that it is the one of India.
 */
function App() {
  const location = useLocation()
  const isLive = useSyncExternalStore(noUpdates, () => true, () => false)
  const page = useMemo(() => {
    const { region, path } = readAddress(location.pathname)
    // There is one 404.html for the whole website, built for the UAE. React has to start from
    // what is in that file; the visitor's own region follows at once.
    return { region: isLive || pagePaths.includes(path) ? region : defaultRegion, path }
  }, [location.pathname, isLive])

  return (
    <RegionContext.Provider value={page}>
      <ScrollToTop />
      <RememberLinkCodes />
      <Routes location={{ ...location, pathname: page.path }}>
        <Route element={<><Seo /><Outlet /></>}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/login" element={<LoginRedirect />} />

          <Route element={<ServicesLayout />}>
            <Route path="/ai-tools" element={<AITools />} />
            <Route path="/solutions/digital-marketing-and-promotions" element={<DigitalMarketingSolutions />} />
            <Route path="/solutions/ai-customer-engagement" element={<AICustomerEngagementSolutions />} />
            <Route path="/solutions/ai-business-automation" element={<AIBusinessAutomationSolutions />} />
            <Route path={PRESENCE_PATH} element={<OurPresence />} />
            {industries.map((industry) => (
              <Route
                key={industry.slug}
                path={industryPaymentPath(industry.slug)}
                element={<IndustryCheckoutPage key={industry.slug} industry={industry} />}
              />
            ))}
          </Route>

          {/* Services with Nested Routes */}
          <Route path="/services" element={<ServicesLayout />}>
            <Route index element={<Services />} />
            <Route path="ai-business-automation" element={<AIBusinessAutomation />} />
            <Route path="ai-business-promotion" element={<AIBusinessPromotion />} />
            <Route path="ai-agent-talk-time" element={<AIAgentTalkTime />} />
            <Route path="ai-automated-chatbot" element={<AIAutomatedChatbot />} />
            <Route path="ai-addon-services" element={<AIAddonServices />} />
            <Route path="industry-specific" element={<IndustrySpecificAI />} />
            {industries.map((industry) => (
              <Route
                key={industry.slug}
                path={`industry-specific/${industry.slug}`}
                element={<IndustryDetailPage slug={industry.slug} />}
              />
            ))}
          </Route>

          {/* Products with Nested Routes */}
          <Route path="/products" element={<ProductsLayout />}>
            <Route path="website-builder" element={<FunnelBuilder />} />
            <Route path="edcrm" element={<EDCRM />} />
            <Route path="emotionai" element={<AIBuilder />} />
          </Route>

          {/* Legal Pages */}
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<TermsAndConditions />} />
        </Route>

        {/* Any other address. It has a title of its own, so it stays outside <Seo />. */}
        <Route element={<ServicesLayout />}>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <PaymentModal />
    </RegionContext.Provider>
  )
}

export default App

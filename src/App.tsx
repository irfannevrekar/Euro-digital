import './App.css'
import type { ReactNode } from 'react'
import { Outlet, Routes, Route } from 'react-router-dom'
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
import RegionalServicesPage from './pages/RegionalServicesPage'
import OurPresence from './pages/OurPresence'
import NotFound from './pages/NotFound'
import RegionalServiceRoute from './components/RegionalServiceRoute'
import { PRESENCE_PATH, regions, regionalServices, regionalSolutions, regionalTools } from './data/regions'
import { industries } from './data/industries'
import { industryPaymentPath } from './utils/industryQuote'

// Existing service pages, reused at /services/<service>/<region>.
const servicePages: Record<string, ReactNode> = {
  'ai-business-automation': <AIBusinessAutomation />,
  'ai-business-promotion': <AIBusinessPromotion />,
  'ai-agent-talk-time': <AIAgentTalkTime />,
  'ai-automated-chatbot': <AIAutomatedChatbot />,
  'ai-addon-services': <AIAddonServices />,
  'industry-specific': <IndustrySpecificAI />,
}

// Existing product pages, reused at /products/<tool>/<region>.
const productPages: Record<string, ReactNode> = {
  'website-builder': <FunnelBuilder />,
  edcrm: <EDCRM />,
  emotionai: <AIBuilder />,
}

// Existing solution pages, reused at /solutions/<solution>/<region>.
const solutionPages: Record<string, ReactNode> = {
  'digital-marketing-and-promotions': <DigitalMarketingSolutions />,
  'ai-customer-engagement': <AICustomerEngagementSolutions />,
  'ai-business-automation': <AIBusinessAutomationSolutions />,
}

function App() {
  return (
    <>
      <ScrollToTop />
      <RememberLinkCodes />
      <Routes>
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
            {regions.flatMap((region) =>
              regionalSolutions.map((solution) => (
                <Route
                  key={`${solution.slug}-${region.slug}`}
                  path={`/solutions/${solution.slug}/${region.slug}`}
                  element={
                    <RegionalServiceRoute region={region} service={solution}>
                      {solutionPages[solution.slug]}
                    </RegionalServiceRoute>
                  }
                />
              )),
            )}
            <Route path={PRESENCE_PATH} element={<OurPresence />} />
            {regions.map((region) => (
              <Route key={region.slug} path={region.path} element={<RegionalServicesPage slug={region.slug} />} />
            ))}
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
            {regions.flatMap((region) =>
              regionalServices.map((service) => (
                <Route
                  key={`${service.slug}-${region.slug}`}
                  path={`${service.slug}/${region.slug}`}
                  element={
                    <RegionalServiceRoute region={region} service={service}>
                      {servicePages[service.slug]}
                    </RegionalServiceRoute>
                  }
                />
              )),
            )}
          </Route>

          {/* Products with Nested Routes */}
          <Route path="/products" element={<ProductsLayout />}>
            <Route path="website-builder" element={<FunnelBuilder />} />
            <Route path="edcrm" element={<EDCRM />} />
            <Route path="emotionai" element={<AIBuilder />} />
            {regions.flatMap((region) =>
              regionalTools.map((tool) => (
                <Route
                  key={`${tool.slug}-${region.slug}`}
                  path={`${tool.slug}/${region.slug}`}
                  element={
                    <RegionalServiceRoute region={region} service={tool}>
                      {productPages[tool.slug]}
                    </RegionalServiceRoute>
                  }
                />
              )),
            )}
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
    </>
  )
}

export default App

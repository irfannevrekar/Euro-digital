import type { IndustryItem } from "../../data/industries";
import { industryVisuals } from "../../data/industryVisuals";
import AddonsSection from "./AddonsSection";
import BeforeAfterSection from "./BeforeAfterSection";
import ClosingSection from "./ClosingSection";
import FoundationSection from "./FoundationSection";
import "./industry-story.css";
import JourneySection from "./JourneySection";
import ProblemSection from "./ProblemSection";
import QuestionsSection from "./QuestionsSection";
import SolutionsSection from "./SolutionsSection";

/**
 * Everything on an industry page from "The problem" to the closing call to action.
 * Wording comes from data/industries.ts and artwork from data/industryVisuals.ts.
 * The breadcrumb bar and hero stay in IndustryDetailPage.
 */
function IndustryStory({ industry }: { industry: IndustryItem }) {
  // A new industry still shows all its content before it has artwork of its own.
  const visuals = industryVisuals[industry.slug] ?? industryVisuals.consultancy;

  return (
    <div className="ind-story" data-accent={visuals.accent}>
      <ProblemSection industry={industry} visuals={visuals} />
      <SolutionsSection industry={industry} visuals={visuals} />
      <BeforeAfterSection industry={industry} visuals={visuals} />
      <AddonsSection industry={industry} visuals={visuals} />
      <FoundationSection visuals={visuals} />
      <JourneySection visuals={visuals} />
      <QuestionsSection industry={industry} visuals={visuals} />
      <ClosingSection industry={industry} visuals={visuals} />
    </div>
  );
}

export default IndustryStory;

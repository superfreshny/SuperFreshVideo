import { Composition } from "remotion";
import { ProductShort, type ProductShortProps } from "./ProductShort";
import { StoryAd, storyAdDuration, type StoryAdProps } from "./story/StoryAd";

const FPS = 30;

// Sample props for Remotion Studio. scripts/run_batch.py passes real ones with --props.
const defaultProps: ProductShortProps = {
  lang: "bn",
  brandName: "Super Fresh",
  phone: "(929) 438-1198",
  primaryColor: "#E1306C",
  logo: null,
  images: [],
  name: "সুপার ফ্রেশ সুগন্ধি কালিজিরা চাল",
  tagline: "ছোট ছোট দানা, ভরপুর সুগন্ধ।",
  pack: "প্রতি কার্টনে ১০ পাউন্ডের ৪টি ব্যাগ।",
  ctaTitle: "পাইকারি দামে পাওয়া যায়",
  ctaAction: "কল বা হোয়াটসঅ্যাপ করুন",
  audio: null,
  captions: [
    { start: 0, end: 3, text: "সুপার ফ্রেশ সুগন্ধি কালিজিরা চাল।" },
    { start: 3, end: 7, text: "পোলাও, পায়েস আর খিচুড়িতে একদম দেশি স্বাদ।" },
  ],
  durationInSeconds: 12,
  endCardSeconds: 3,
};

const storyDefaults: StoryAdProps = { timeline: null, phone: "(929) 438-1198", website: "superfreshusa.com" };

export const RemotionRoot: React.FC = () => (
  <>
  <Composition
    id="ProductShort"
    component={ProductShort}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={defaultProps.durationInSeconds * FPS}
    defaultProps={defaultProps}
    calculateMetadata={({ props }) => ({
      durationInFrames: Math.max(1, Math.round(props.durationInSeconds * FPS)),
    })}
  />
  {/* Story ads: scripts/story_render.py passes the timeline written by story_build.py. */}
  <Composition
    id="StoryAd"
    component={StoryAd}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={150}
    defaultProps={storyDefaults}
    calculateMetadata={({ props }) => ({ durationInFrames: storyAdDuration(props.timeline, FPS) })}
  />
  </>
);

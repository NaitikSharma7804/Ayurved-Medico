"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronDown,
  FileCheck2,
  Leaf,
  MapPin,
  Package,
  ShoppingBag,
  Smartphone,
  Stethoscope,
  UserRound,
  Video,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";

export default function HomeContent() {
  const { locale } = useLanguage();
  const say = (en: string, hi: string, pa: string) => ({ en, hi, pa })[locale];
  const testing = process.env.NEXT_PUBLIC_FIREBASE_TEST_ONLY === "true";
  const consult = say(
    "Free video consultation",
    "मुफ़्त वीडियो परामर्श",
    "ਮੁਫ਼ਤ ਵੀਡੀਓ ਸਲਾਹ",
  );
  const shop = say("Browse medicines", "दवाइयाँ देखें", "ਦਵਾਈਆਂ ਵੇਖੋ");
  const actions = [
    [
      UserRound,
      say("Patient portal", "मरीज़ पोर्टल", "ਮਰੀਜ਼ ਪੋਰਟਲ"),
      "/portal",
    ],
    [
      FileCheck2,
      say("Verify a prescription", "पर्ची जाँचें", "ਪਰਚੀ ਦੀ ਜਾਂਚ ਕਰੋ"),
      "/prescriptions/verify",
    ],
    [
      Package,
      say("Track your orders", "ऑर्डर की स्थिति", "ਆਰਡਰ ਦੀ ਸਥਿਤੀ"),
      "/portal",
    ],
  ] as const;
  const steps = [
    [
      Smartphone,
      say("Tell us what’s wrong", "अपनी परेशानी बताएँ", "ਆਪਣੀ ਤਕਲੀਫ਼ ਦੱਸੋ"),
      say(
        "Sign in with your mobile number and one-time code. Tell the doctor about your symptoms, when they started and any medicines you take.",
        "मोबाइल नंबर और ओटीपी से साइन इन करें। बताएँ कि तकलीफ़ कब शुरू हुई और आप कौन सी दवाइयाँ लेते हैं।",
        "ਮੋਬਾਈਲ ਨੰਬਰ ਅਤੇ ਓਟੀਪੀ ਨਾਲ ਸਾਈਨ ਇਨ ਕਰੋ। ਦੱਸੋ ਕਿ ਤਕਲੀਫ਼ ਕਦੋਂ ਸ਼ੁਰੂ ਹੋਈ ਅਤੇ ਤੁਸੀਂ ਕਿਹੜੀਆਂ ਦਵਾਈਆਂ ਲੈਂਦੇ ਹੋ।",
      ),
    ],
    [
      Stethoscope,
      say("Meet your doctor", "डॉक्टर से बात करें", "ਡਾਕਟਰ ਨਾਲ ਗੱਲ ਕਰੋ"),
      say(
        "Allow camera and microphone access. When the doctor joins, discuss your concerns and ask what to do next. Any prescription they issue will appear in your portal.",
        "कैमरा और माइक की अनुमति दें। वीडियो पर डॉक्टर से अपने सवाल पूछें। डॉक्टर की जारी की गई पर्ची पोर्टल पर मिलेगी।",
        "ਕੈਮਰੇ ਅਤੇ ਮਾਈਕ ਦੀ ਇਜਾਜ਼ਤ ਦਿਓ। ਵੀਡੀਓ ਤੇ ਡਾਕਟਰ ਨੂੰ ਆਪਣੇ ਸਵਾਲ ਪੁੱਛੋ। ਡਾਕਟਰ ਵੱਲੋਂ ਜਾਰੀ ਪਰਚੀ ਪੋਰਟਲ ਤੇ ਮਿਲੇਗੀ।",
      ),
    ],
    [
      ShoppingBag,
      say("Order for home delivery", "घर पर दवा मँगाएँ", "ਘਰ ਦਵਾਈ ਮੰਗਵਾਓ"),
      say(
        "Choose your medicines, enter your PIN code and add a prescription if required. Check the total before placing your order. Follow its progress in your portal.",
        "दवा चुनें, पिन कोड डालें और ज़रूरत हो तो पर्ची जोड़ें। ऑर्डर से पहले कुल कीमत देखें। पोर्टल पर ऑर्डर की स्थिति देखें।",
        "ਦਵਾਈ ਚੁਣੋ, ਪਿੰਨ ਕੋਡ ਭਰੋ ਅਤੇ ਲੋੜ ਪੈਣ ਤੇ ਪਰਚੀ ਜੋੜੋ। ਆਰਡਰ ਤੋਂ ਪਹਿਲਾਂ ਕੁੱਲ ਕੀਮਤ ਵੇਖੋ। ਪੋਰਟਲ ਤੇ ਆਰਡਰ ਦੀ ਸਥਿਤੀ ਵੇਖੋ।",
      ),
    ],
  ] as const;
  const faq = [
    [
      say(
        "What does the free visit cover?",
        "मुफ़्त परामर्श में क्या शामिल है?",
        "ਮੁਫ਼ਤ ਸਲਾਹ ਵਿੱਚ ਕੀ ਸ਼ਾਮਲ ਹੈ?",
      ),
      say(
        "There is no fee for the video consultation. Medicines and any delivery charges are separate. You can see the cost at checkout.",
        "वीडियो परामर्श मुफ़्त है। दवाइयों और डिलीवरी का खर्च अलग है। भुगतान से पहले कुल रकम देखें।",
        "ਵੀਡੀਓ ਸਲਾਹ ਮੁਫ਼ਤ ਹੈ। ਦਵਾਈਆਂ ਅਤੇ ਡਿਲੀਵਰੀ ਦਾ ਖਰਚਾ ਵੱਖਰਾ ਹੈ। ਭੁਗਤਾਨ ਤੋਂ ਪਹਿਲਾਂ ਕੁੱਲ ਰਕਮ ਵੇਖੋ।",
      ),
    ],
    [
      say(
        "Do I need an app or an email address?",
        "क्या ऐप या ईमेल ज़रूरी है?",
        "ਕੀ ਐਪ ਜਾਂ ਈਮੇਲ ਜ਼ਰੂਰੀ ਹੈ?",
      ),
      say(
        "No. Open the website on a phone or computer with a camera, microphone and internet connection. Patients can sign in without an email address or password.",
        "नहीं। इंटरनेट, कैमरा और माइक वाले फ़ोन या कंप्यूटर पर वेबसाइट खोलें। मरीज़ों को ईमेल या पासवर्ड की ज़रूरत नहीं है।",
        "ਨਹੀਂ। ਇੰਟਰਨੈੱਟ, ਕੈਮਰੇ ਅਤੇ ਮਾਈਕ ਵਾਲੇ ਫ਼ੋਨ ਜਾਂ ਕੰਪਿਊਟਰ ਤੇ ਵੈੱਬਸਾਈਟ ਖੋਲ੍ਹੋ। ਮਰੀਜ਼ਾਂ ਨੂੰ ਈਮੇਲ ਜਾਂ ਪਾਸਵਰਡ ਦੀ ਲੋੜ ਨਹੀਂ।",
      ),
    ],
    [
      say(
        "Can I order without a consultation?",
        "क्या मैं बिना परामर्श के दवा मँगा सकता हूँ?",
        "ਕੀ ਮੈਂ ਸਲਾਹ ਤੋਂ ਬਿਨਾਂ ਦਵਾਈ ਮੰਗਵਾ ਸਕਦਾ ਹਾਂ?",
      ),
      say(
        "You can browse the pharmacy directly. Medicines marked as prescription-only require a valid prescription before the pharmacy can supply them.",
        "आप सीधे फ़ार्मेसी में दवाइयाँ देख सकते हैं। जिन दवाओं पर पर्ची ज़रूरी लिखी है, उनके लिए मान्य पर्ची चाहिए।",
        "ਤੁਸੀਂ ਸਿੱਧਾ ਫਾਰਮੇਸੀ ਵਿੱਚ ਦਵਾਈਆਂ ਵੇਖ ਸਕਦੇ ਹੋ। ਜਿਨ੍ਹਾਂ ਦਵਾਈਆਂ ਲਈ ਪਰਚੀ ਲਾਜ਼ਮੀ ਹੈ, ਉਨ੍ਹਾਂ ਲਈ ਸਹੀ ਪਰਚੀ ਚਾਹੀਦੀ ਹੈ।",
      ),
    ],
    [
      say(
        "Do you deliver to my village?",
        "क्या मेरे गाँव में डिलीवरी होगी?",
        "ਕੀ ਮੇਰੇ ਪਿੰਡ ਵਿੱਚ ਡਿਲੀਵਰੀ ਹੋਵੇਗੀ?",
      ),
      say(
        "Enter the six-digit PIN code for your delivery address in the pharmacy to check whether delivery is available in your area.",
        "फ़ार्मेसी में अपने पते का छह अंकों का पिन कोड डालकर डिलीवरी की उपलब्धता जाँचें।",
        "ਫਾਰਮੇਸੀ ਵਿੱਚ ਆਪਣੇ ਪਤੇ ਦਾ ਛੇ ਅੰਕਾਂ ਵਾਲਾ ਪਿੰਨ ਕੋਡ ਭਰ ਕੇ ਡਿਲੀਵਰੀ ਦੀ ਉਪਲਬਧਤਾ ਵੇਖੋ।",
      ),
    ],
  ];
  const wrap = "mx-auto max-w-7xl px-5 sm:px-8";
  return (
    <div lang={locale} className="text-forest-900">
      <section className="bg-cream-50">
        <div
          className={
            wrap +
            " grid items-center gap-8 py-9 md:grid-cols-2 lg:gap-14 lg:py-16"
          }
        >
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-forest-700">
              <MapPin size={16} aria-hidden />
              {say(
                "Sri Ganganagar, Rajasthan",
                "श्रीगंगानगर, राजस्थान",
                "ਸ੍ਰੀ ਗੰਗਾਨਗਰ, ਰਾਜਸਥਾਨ",
              )}
            </p>
            <h1
              className={
                "my-5 font-serif text-[2.85rem] sm:text-6xl xl:text-[4.6rem] " +
                (locale === "en"
                  ? "leading-[1.06] tracking-[-0.045em]"
                  : "leading-tight")
              }
            >
              {say(
                "Ayurvedic care,",
                "आयुर्वेदिक देखभाल,",
                "ਆਯੁਰਵੈਦਿਕ ਦੇਖਭਾਲ,",
              )}{" "}
              <span className="block text-saffron-700 italic">
                {say("from home.", "अब घर से।", "ਹੁਣ ਘਰ ਤੋਂ।")}
              </span>
            </h1>
            <p className="max-w-lg text-base leading-7 text-ink-700 lg:text-lg lg:leading-8">
              {say(
                "Speak with an Ayurveda doctor by video at no charge. Find your prescription in your patient portal and order medicines from Punjab Ayurved College’s Pharmacy for delivery to your home.",
                "वीडियो पर आयुर्वेद डॉक्टर से मुफ़्त सलाह लें। पोर्टल पर अपनी पर्ची देखें और पंजाब आयुर्वेद कॉलेज की फ़ार्मेसी से घर पर दवाइयाँ मँगाएँ।",
                "ਵੀਡੀਓ ਤੇ ਆਯੁਰਵੈਦਿਕ ਡਾਕਟਰ ਤੋਂ ਮੁਫ਼ਤ ਸਲਾਹ ਲਓ। ਪੋਰਟਲ ਤੇ ਆਪਣੀ ਪਰਚੀ ਵੇਖੋ ਅਤੇ ਪੰਜਾਬ ਆਯੁਰਵੇਦ ਕਾਲਜ ਦੀ ਫਾਰਮੇਸੀ ਤੋਂ ਘਰ ਦਵਾਈਆਂ ਮੰਗਵਾਓ।",
              )}
            </p>
            <div className="mt-7 flex flex-col flex-wrap gap-3 sm:flex-row">
              <Link
                href="/free-consultation"
                className="btn-primary gap-2 !py-3.5"
              >
                <Video size={19} aria-hidden />
                {consult}
              </Link>
              <Link href="/pharmacy" className="btn-secondary gap-2 !py-3.5">
                <ShoppingBag size={18} aria-hidden />
                {shop}
              </Link>
            </div>
            {testing && (
              <p className="mt-4 max-w-md text-sm leading-5 text-ink-700">
                {say(
                  "Patient sign-in is open for testing only. Use the test number and code provided by the pharmacy.",
                  "अभी केवल परीक्षण के लिए साइन इन कर सकते हैं। फ़ार्मेसी का दिया हुआ टेस्ट नंबर और कोड डालें।",
                  "ਫਿਲਹਾਲ ਸਿਰਫ਼ ਟੈਸਟ ਲਈ ਸਾਈਨ ਇਨ ਕਰ ਸਕਦੇ ਹੋ। ਫਾਰਮੇਸੀ ਵੱਲੋਂ ਦਿੱਤਾ ਟੈਸਟ ਨੰਬਰ ਅਤੇ ਕੋਡ ਵਰਤੋ।",
                )}
              </p>
            )}
          </div>
          <Image
            src="/consultation.png"
            width={1448}
            height={1086}
            priority
            sizes="(min-width:1280px) 580px, (min-width:768px) 47vw, 95vw"
            alt=""
            className="aspect-[4/3] w-full rounded-[1.75rem] rounded-tr-[6rem] object-cover md:aspect-[5/4] md:rounded-tr-[9rem]"
          />
        </div>
      </section>
      <nav
        aria-label={say("Patient tools", "मरीज़ सेवाएँ", "ਮਰੀਜ਼ ਸੇਵਾਵਾਂ")}
        className="bg-forest-900 text-white"
      >
        <div
          className={
            wrap +
            " grid divide-y divide-white/20 md:grid-cols-3 md:divide-x md:divide-y-0 md:py-5"
          }
        >
          {actions.map(([Icon, label, url]) => (
            <Link
              key={label}
              href={url}
              className="group flex items-center gap-3 py-4 font-medium hover:text-saffron-100 md:justify-center md:px-4 md:py-2"
            >
              <Icon className="text-[#edc187]" size={22} aria-hidden />
              {label}
              <ArrowUpRight
                size={17}
                aria-hidden
                className="ml-auto transition-transform group-hover:translate-x-1 md:ml-2"
              />
            </Link>
          ))}
        </div>
      </nav>
      <section className={wrap + " py-14 lg:py-20"}>
        <h2 className="flex items-center gap-3 font-serif text-3xl sm:text-4xl">
          <Leaf className="text-saffron-700" aria-hidden />
          {say("How it works", "सेवा कैसे लें", "ਸੇਵਾ ਕਿਵੇਂ ਲੈਣੀ ਹੈ")}
        </h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3 lg:gap-14">
          {steps.map(([Icon, title, body], i) => (
            <li key={title} className="border-t border-cream-300 pt-5">
              <div className="flex items-center justify-between text-saffron-700">
                <Icon size={28} strokeWidth={1.6} aria-hidden />
                <span className="font-serif text-xl" aria-hidden>
                  0{i + 1}
                </span>
              </div>
              <h3 className="mb-2 mt-4 font-serif text-2xl">{title}</h3>
              <p className="leading-7 text-ink-700">{body}</p>
            </li>
          ))}
        </ol>
      </section>
      <section
        className={
          wrap + " grid gap-6 border-t border-cream-300 pt-12 md:grid-cols-3"
        }
      >
        <h2 className="font-serif text-3xl sm:text-4xl">
          {say("Common questions", "आम सवाल", "ਆਮ ਸਵਾਲ")}
        </h2>
        <div className="md:col-span-2">
          {faq.map(([q, a]) => (
            <details key={q} className="group border-b border-cream-300">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-semibold [&::-webkit-details-marker]:hidden">
                {q}
                <ChevronDown
                  aria-hidden
                  className="shrink-0 group-open:rotate-180"
                  size={19}
                />
              </summary>
              <p className="max-w-2xl pb-5 leading-7 text-ink-700">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

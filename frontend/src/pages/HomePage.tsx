import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  ChefHat,
  Clock,
  Info,
  MapPin,
  Phone,
  QrCode,
  Sparkles,
  Star,
  Tag,
  Utensils,
} from 'lucide-react';
import { ChefCarousel } from '@/components/ChefCarousel';
import { MenuCard } from '@/components/MenuCard';
import { SkeletonCard } from '@/components/SkeletonCard';
import { useIsTouchDevice, usePrefersReducedMotion } from '@/hooks/useCapabilities';
import { api } from '@/services/api';
import type { Category, MenuItem, Offer, RestaurantSettings, Review } from '@/types';
import { formatCurrency } from '@/utils/format';

const LazyCulinary3DShowcase = lazy(() => import('@/components/Culinary3DShowcase'));

gsap.registerPlugin(ScrollTrigger);

export function HomePage() {
  const heroRef = useRef<HTMLDivElement>(null);
  const sectionsRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const isTouch = useIsTouchDevice();
  const [heroShift, setHeroShift] = useState({ x: 0, y: 0 });
  const [chefDietary, setChefDietary] = useState<'all' | 'veg' | 'non-veg'>('all');

  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api.get<RestaurantSettings>('/settings'),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<Category[]>('/categories'),
  });

  const { data: menuItems = [], isLoading: menuLoading } = useQuery({
    queryKey: ['menu-items', 'home'],
    queryFn: () => api.get<MenuItem[]>('/menu?availableOnly=true'),
  });

  const { data: offers = [] } = useQuery({
    queryKey: ['public-offers'],
    queryFn: () => api.get<Offer[]>('/offers'),
  });

  const { data: reviewData } = useQuery({
    queryKey: ['public-reviews'],
    queryFn: () =>
      api.get<{
        reviews: Review[];
        summary: {
          totalReviews: number;
          averageRestaurantRating: number;
          averageServiceRating: number;
        };
      }>('/reviews'),
  });

  useEffect(() => {
    if (reducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.from('.hero-stagger', {
        y: 32,
        opacity: 0,
        duration: 0.85,
        stagger: 0.11,
        ease: 'power3.out',
      });

      gsap.utils.toArray<HTMLElement>('.clip-reveal').forEach((el) => {
        gsap.fromTo(
          el,
          { clipPath: 'inset(10% 0% 10% 0%)', opacity: 0.4 },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            opacity: 1,
            duration: 0.85,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          }
        );
      });

      gsap.utils.toArray<HTMLElement>('.scroll-reveal').forEach((el) => {
        gsap.from(el, {
          y: 26,
          opacity: 0,
          duration: 0.68,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 87%',
            once: true,
          },
        });
      });
    }, sectionsRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  const currency = settings?.currencySymbol || '₹';
  const chefCarouselItems = menuItems.filter((i) => i.isChefRecommended).slice(0, 6);
  const chefPicks = menuItems
    .filter((i) => i.isChefRecommended)
    .filter((i) => (chefDietary === 'veg' ? i.isVeg : chefDietary === 'non-veg' ? !i.isVeg : true))
    .slice(0, 4);
  const orderedDishes = menuItems
    .filter((i) => i.orderCount > 0)
    .sort((a, b) => b.orderCount - a.orderCount)
    .slice(0, 4);
  const reviews = reviewData?.reviews || [];

  return (
    <div ref={sectionsRef}>
      {/* Cinematic Full-Bleed Zoomed-In Hero */}
      <section
        ref={heroRef}
        onMouseMove={(e) => {
          if (isTouch || reducedMotion) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - rect.left) / rect.width - 0.5) * 16;
          const y = ((e.clientY - rect.top) / rect.height - 0.5) * 12;
          setHeroShift({ x, y });
        }}
        onMouseLeave={() => setHeroShift({ x: 0, y: 0 })}
        className="relative flex min-h-[90vh] items-center overflow-hidden bg-earth-dark text-ivory"
      >
        <img
          src="/images/dishes/hero-feast.webp"
          alt="SmartDine Indian culinary spread with copper bowls of curry, saffron biryani, and tandoori naan"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-60 transition-transform duration-300 ease-out"
          style={{
            transform: `scale(1.12) translate3d(${-heroShift.x}px, ${-heroShift.y}px, 0)`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1A1811]/95 via-[#242319]/78 to-[#242319]/25" />

        {/* Subtle Botanical Spice Linework Motifs */}
        {!reducedMotion && (
          <svg
            aria-hidden="true"
            viewBox="0 0 120 120"
            className="pointer-events-none absolute right-10 top-14 hidden h-28 w-28 text-amber-light/20 lg:block"
          >
            <path
              d="M60 12 L68 46 L102 36 L76 62 L98 92 L62 76 L46 108 L48 70 L14 66 L46 52 L28 22 L54 44 Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
        )}

        <div className="relative z-10 mx-auto w-full max-w-[1380px] px-5 py-20 sm:px-8 lg:px-12">
          <div className="max-w-3xl">
            <p className="hero-stagger inline-flex items-center gap-2 rounded-md border border-amber-light/45 bg-ink/60 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-amber-light">
              <QrCode className="h-4 w-4" />
              Table QR Dining Experience
            </p>
            <h1 className="hero-stagger mt-6 font-serif text-5xl font-bold leading-[1.03] tracking-tight text-ivory sm:text-6xl lg:text-[4.5rem]">
              {settings?.restaurantName || 'SmartDine Kitchen & Table'}
            </h1>
            <p className="hero-stagger mt-6 max-w-2xl text-lg leading-relaxed text-ivory/90 sm:text-xl">
              {settings?.tagline ||
                'Handcrafted Indian cuisine prepared to order, scan your table QR code, customize your dishes, and follow your meal live from our tandoor to your table.'}
            </p>
            <div className="hero-stagger mt-9 flex flex-wrap items-center gap-4">
              <Link
                to="/menu"
                data-magnetic="true"
                className="inline-flex items-center gap-2.5 rounded-md bg-amber-gold px-7 py-4 text-base font-semibold text-earth-dark shadow-editorial transition-all hover:-translate-y-0.5 hover:bg-amber-dark"
              >
                Explore Full Menu <ArrowRight className="h-5 w-5" />
              </Link>
              <Link
                to="/offers"
                data-magnetic="true"
                className="inline-flex items-center gap-2 rounded-md border border-ivory/50 bg-ink/45 px-7 py-4 text-base font-semibold text-ivory transition-colors hover:bg-ivory/15"
              >
                Today&apos;s Offers
              </Link>
            </div>
            <div className="hero-stagger mt-10 flex flex-wrap gap-x-7 gap-y-2 border-t border-ivory/20 pt-5 text-xs font-medium tracking-wide text-ivory/85 sm:text-sm">
              <span>• 9 Courses &amp; 80+ Kitchen Dishes</span>
              <span>• Live Ticket Tracking</span>
              <span>• Zero Mandatory Registration</span>
            </div>
          </div>
        </div>
      </section>

      {settings?.sampleMenuNoticeEnabled && (
        <div className="border-b border-earth/15 bg-ivory-200/65 px-4 py-2.5 text-center text-xs text-earth-dark">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Info className="h-3.5 w-3.5 text-amber-dark" />
            {settings.sampleMenuNoticeText ||
              'Sample catalog active: prices, ingredients, and restaurant details are sample entries pending restaurant owner sign-off.'}
          </span>
        </div>
      )}

      {/* Food Categories (9 Courses) */}
      <section className="scroll-reveal mx-auto max-w-[1380px] px-5 py-16 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
              Nine Curated Courses
            </p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-ink sm:text-4xl">
              Browse by Category
            </h2>
          </div>
          <Link
            to="/menu"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-earth hover:text-amber-dark"
          >
            Full Digital Menu <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {categories.map((cat) => (
            <Link
              key={cat._id}
              to={`/menu?category=${cat.slug}`}
              className="group rounded-lg border border-earth/15 bg-ivory-50 p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-amber-gold hover:shadow-editorial"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-dark">
                Course {String(cat.displayOrder).padStart(2, '0')}
              </p>
              <h3 className="mt-1.5 font-serif text-lg font-semibold text-ink group-hover:text-earth">
                {cat.name}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted line-clamp-2">
                {cat.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Interactive Chef-Special Carousel */}
      {chefCarouselItems.length > 0 && (
        <section className="scroll-reveal mx-auto max-w-[1380px] px-5 pb-16 sm:px-8 lg:px-12">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-dark">
              Featured Tasting Spotlight
            </p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-ink sm:text-4xl">
              From the Chef&apos;s Pass
            </h2>
          </div>
          <ChefCarousel items={chefCarouselItems} currencySymbol={currency} />
        </section>
      )}

      {/* Interactive 3D Craft & Restaurant Introduction */}
      <section className="scroll-reveal border-y border-earth/15 bg-ivory-200/45 py-16">
        <div className="mx-auto grid max-w-[1380px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-2 lg:px-12">
          <div className="clip-reveal">
            <Suspense
              fallback={
                <div className="flex h-[380px] items-center justify-center rounded-xl border border-earth/15 bg-ivory-50 text-sm text-ink-muted">
                  Loading 3D copper dining showcase...
                </div>
              }
            >
              <LazyCulinary3DShowcase />
            </Suspense>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
              Kitchen Philosophy
            </p>
            <h2 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-4xl">
              Crafted fresh to every table ticket
            </h2>
            <p className="mt-4 text-base leading-relaxed text-ink-muted">
              {settings?.description ||
                'Every curry, tandoori skewer, and dum biryani is finished to order in our kitchen. Our QR table system sends your customization notes straight to the kitchen display without waiting.'}
            </p>
            <div className="mt-8 grid grid-cols-2 gap-4 border-t border-earth/15 pt-6">
              <div>
                <h3 className="font-serif text-base font-semibold text-earth">
                  Live Kitchen Sync
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  Real-time order acceptance, prep estimates, and ready alerts right at your seat.
                </p>
              </div>
              <div>
                <h3 className="font-serif text-base font-semibold text-earth">
                  Transparent Ingredients
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  Clear spice levels, portion sizes, add-ons, and declared allergen notes on every dish.
                </p>
              </div>
            </div>
            <Link
              to="/about"
              className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-earth hover:text-amber-dark"
            >
              Read Our Kitchen Story <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Chef Recommendations Grid with Dietary Toggle */}
      <section className="scroll-reveal mx-auto max-w-[1380px] px-5 py-16 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-amber-dark">
              <ChefHat className="h-3.5 w-3.5" /> Curated by Kitchen Leadership
            </p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-ink sm:text-4xl">
              Chef Recommendations
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-md border border-earth/20 bg-ivory-50 p-1 text-xs font-semibold">
              {(['all', 'veg', 'non-veg'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setChefDietary(mode)}
                  className={`rounded px-3 py-1 transition-colors ${
                    chefDietary === mode
                      ? 'bg-earth text-ivory'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {mode === 'all' ? 'All' : mode === 'veg' ? 'Pure Veg' : 'Non-Veg'}
                </button>
              ))}
            </div>
            <Link
              to="/recommendations"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-earth hover:text-amber-dark"
            >
              View Pairing Guide <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {menuLoading
            ? Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
            : chefPicks.map((item) => (
                <MenuCard key={item._id} item={item} currencySymbol={currency} />
              ))}
        </div>
      </section>

      {/* Popular Dishes Based on Actual Orders */}
      {orderedDishes.length > 0 && (
        <section className="scroll-reveal mx-auto max-w-[1380px] px-5 pb-16 sm:px-8 lg:px-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
                <Sparkles className="h-3.5 w-3.5" /> Verified Table Favorites
              </p>
              <h2 className="mt-1 font-serif text-3xl font-bold text-ink sm:text-4xl">
                Most Ordered Dishes
              </h2>
            </div>
            <Link
              to="/menu?sort=popular"
              className="text-sm font-semibold text-earth hover:text-amber-dark"
            >
              See All Popular →
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {orderedDishes.map((item) => (
              <MenuCard key={item._id} item={item} currencySymbol={currency} />
            ))}
          </div>
        </section>
      )}

      {/* Today's Active Offers */}
      {offers.length > 0 && (
        <section className="scroll-reveal border-y border-earth/15 bg-earth text-ivory py-14">
          <div className="mx-auto max-w-[1380px] px-5 sm:px-8 lg:px-12">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-amber-light">
                  <Tag className="h-3.5 w-3.5" /> Active Dining Privileges
                </p>
                <h2 className="mt-1 font-serif text-3xl font-bold text-ivory sm:text-4xl">
                  Today&apos;s Active Offers
                </h2>
              </div>
              <Link
                to="/offers"
                className="rounded-md border border-ivory/35 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-ivory hover:bg-ivory/10"
              >
                All Offers
              </Link>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {offers.map((offer) => (
                <div
                  key={offer._id}
                  className="rounded-lg border border-ivory/20 bg-earth-dark/70 p-6"
                >
                  <span className="inline-block rounded bg-amber-gold px-2.5 py-0.5 font-mono text-xs font-bold text-earth-dark">
                    {offer.discountType === 'percentage'
                      ? `${offer.discountValue}% OFF`
                      : `${formatCurrency(offer.discountValue, currency)} OFF`}
                  </span>
                  <h3 className="mt-3 font-serif text-xl font-semibold text-ivory">
                    {offer.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-ivory/80">{offer.description}</p>
                  <p className="mt-3 text-xs text-amber-light">
                    Minimum order: {formatCurrency(offer.minOrderAmount, currency)} • Applied
                    automatically at checkout
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* How QR Ordering Works */}
      <section className="scroll-reveal mx-auto max-w-[1380px] px-5 py-16 sm:px-8 lg:px-12">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
            Effortless Hospitality
          </p>
          <h2 className="mt-1 font-serif text-3xl font-bold text-ink sm:text-4xl">
            How QR Ordering Works
          </h2>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01',
              title: 'Scan Table QR',
              body: 'Scan the unique QR code at your table to verify your seat and open your dining session.',
              icon: QrCode,
            },
            {
              step: '02',
              title: 'Customize & Add',
              body: 'Filter by veg/non-veg or spice level, pick add-ons, and include kitchen preparation notes.',
              icon: Utensils,
            },
            {
              step: '03',
              title: 'Live Kitchen Tracking',
              body: 'Follow your ticket in real time from Pending → Accepted → Preparing → Ready to Serve.',
              icon: Clock,
            },
            {
              step: '04',
              title: 'Flexible Payment',
              body: 'Pay securely online or choose Pay at Counter; call your waiter or request the bill anytime.',
              icon: Sparkles,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-lg border border-earth/15 bg-ivory-50 p-6 shadow-card"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-amber-dark">
                    STEP {item.step}
                  </span>
                  <Icon className="h-5 w-5 text-earth" />
                </div>
                <h3 className="mt-4 font-serif text-xl font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Genuine Customer Reviews */}
      <section className="scroll-reveal border-t border-earth/15 bg-ivory-200/40 py-16">
        <div className="mx-auto max-w-[1380px] px-5 sm:px-8 lg:px-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
                Verified Completed Orders
              </p>
              <h2 className="mt-1 font-serif text-3xl font-bold text-ink sm:text-4xl">
                Guest Feedback
              </h2>
            </div>
            <Link
              to="/reviews"
              className="text-sm font-semibold text-earth hover:text-amber-dark"
            >
              Read &amp; Submit Reviews →
            </Link>
          </div>

          {reviews.length === 0 ? (
            <div className="mt-8 rounded-lg border border-dashed border-earth/25 bg-ivory-50 p-8 text-center">
              <p className="font-serif text-lg text-ink">No verified guest reviews yet</p>
              <p className="mt-1 text-sm text-ink-muted">
                SmartDine only publishes authentic reviews submitted after completed table orders.
              </p>
            </div>
          ) : (
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {reviews.slice(0, 3).map((rev) => (
                <article
                  key={rev._id}
                  className="rounded-lg border border-earth/15 bg-ivory-50 p-6 shadow-card"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-base font-semibold text-ink">
                      {rev.reviewerName}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-amber-light px-2 py-0.5 font-mono text-xs font-semibold text-earth-dark">
                      <Star className="h-3 w-3 fill-amber-gold text-amber-gold" />
                      {rev.restaurantRating}/5
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                  <p className="mt-3 text-[11px] uppercase tracking-wider text-sage-dark">
                    Verified Table {rev.tableNumber} Order
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Contact Snapshot from Admin Settings */}
      <section className="scroll-reveal mx-auto max-w-[1380px] px-5 py-14 sm:px-8 lg:px-12">
        <div className="grid gap-6 rounded-xl border border-earth/20 bg-ivory-50 p-6 shadow-card md:grid-cols-3 md:p-8">
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-amber-dark" />
            <div>
              <h3 className="font-serif text-base font-semibold text-ink">Location</h3>
              <p className="mt-1 text-sm text-ink-muted">{settings?.address}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-dark" />
            <div>
              <h3 className="font-serif text-base font-semibold text-ink">Dining Hours</h3>
              <p className="mt-1 text-sm text-ink-muted">{settings?.openingHours}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="mt-0.5 h-5 w-5 shrink-0 text-amber-dark" />
            <div>
              <h3 className="font-serif text-base font-semibold text-ink">
                Reservations &amp; Desk
              </h3>
              <p className="mt-1 text-sm text-ink-muted">
                {settings?.phone} • {settings?.email}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

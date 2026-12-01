import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Info,
  MapPin,
  RotateCcw,
  Search,
  Send,
  Truck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_BUYERS, getCropDisplayName } from '../data/demoData';
import { formatInr } from '../lib/estimator';
import { getTranslations } from '../lib/i18n';
import { BLUEPRINT_LIMITS, BuyerListing } from '../types/kisan';

export function MarketplaceView() {
  const { profile, inquiries, marketplaceListings, language, createBuyerInquiry } = useApp();
  const t = getTranslations(language);

  const [selectedCrop, setSelectedCrop] = useState('ALL');
  const [selectedState, setSelectedState] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [pickupOnly, setPickupOnly] = useState(false);

  const [activeBuyer, setActiveBuyer] = useState<BuyerListing | null>(null);
  const [offerQty, setOfferQty] = useState('25');
  const [expectedPrice, setExpectedPrice] = useState('');
  const [farmerPhone, setFarmerPhone] = useState(profile?.phone || '');
  const [message, setMessage] = useState('');
  const [offerError, setOfferError] = useState('');
  const [sending, setSending] = useState(false);

  // Merge persistent real buyer listings first, followed by clearly labelled sample demo listings
  const combinedListings = useMemo(() => {
    const real = marketplaceListings.map((l) => ({ ...l, isDemoListing: false }));
    const demo = DEMO_BUYERS.map((d) => ({ ...d, isDemoListing: true }));
    return [...real, ...demo];
  }, [marketplaceListings]);

  const crops = useMemo(
    () => Array.from(new Set(combinedListings.map((b) => b.requiredCrop))).sort(),
    [combinedListings],
  );
  const states = useMemo(
    () => Array.from(new Set(combinedListings.map((b) => b.state))).sort(),
    [combinedListings],
  );

  const sentBuyerIds = useMemo(
    () => new Set(inquiries.filter((i) => i.status === 'sent').map((i) => i.buyerId)),
    [inquiries],
  );

  const filteredBuyers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedListings
      .filter((b) => {
        if (selectedCrop !== 'ALL' && b.requiredCrop !== selectedCrop) return false;
        if (selectedState !== 'ALL' && b.state !== selectedState) return false;
        if (pickupOnly && !b.pickupAvailable) return false;
        if (q) {
          const hay =
            `${b.buyerName} ${b.organizationType} ${b.requiredCrop} ${b.requiredCropHi} ${b.location} ${b.state}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (Boolean(a.isDemoListing) !== Boolean(b.isDemoListing)) {
          return a.isDemoListing ? 1 : -1;
        }
        return b.offeredPricePerQuintal - a.offeredPricePerQuintal;
      });
  }, [combinedListings, selectedCrop, selectedState, searchQuery, pickupOnly]);

  const openOfferModal = (buyer: BuyerListing) => {
    setActiveBuyer(buyer);
    setOfferQty(String(Math.min(50, buyer.quantityQuintals)));
    setExpectedPrice(String(buyer.offeredPricePerQuintal));
    setFarmerPhone(profile?.phone || '');
    setMessage('');
    setOfferError('');
  };

  const handleSendOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBuyer) return;
    setOfferError('');

    const qtyNum = Number(offerQty);
    const priceNum = Number(expectedPrice);

    if (!Number.isFinite(qtyNum) || qtyNum <= 0 || qtyNum > BLUEPRINT_LIMITS.quantityMax) {
      setOfferError('Enter a valid quantity in quintals (greater than 0).');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0 || priceNum > BLUEPRINT_LIMITS.priceMax) {
      setOfferError('Enter a valid expected price per quintal.');
      return;
    }
    if (!BLUEPRINT_LIMITS.phoneRegex.test(farmerPhone.trim())) {
      setOfferError('Enter a valid mobile number for callback.');
      return;
    }

    setSending(true);
    try {
      await createBuyerInquiry({
        buyerId: activeBuyer.id,
        buyerName: activeBuyer.buyerName,
        cropName: activeBuyer.requiredCrop,
        offeredQuantityQuintals: qtyNum,
        expectedPricePerQuintal: priceNum,
        farmerPhone: farmerPhone.trim(),
        message: message.trim(),
      });
      setActiveBuyer(null);
    } catch (err) {
      setOfferError(err instanceof Error ? err.message : 'Unable to send offer.');
    } finally {
      setSending(false);
    }
  };

  const resetFilters = () => {
    setSelectedCrop('ALL');
    setSelectedState('ALL');
    setSearchQuery('');
    setPickupOnly(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          {t.marketplace.pageTitle}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t.marketplace.pageSub}</p>
      </div>

      {/* Directory Notice */}
      <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-xl p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
          {t.disclaimers.marketplaceBanner}
        </p>
      </div>

      {/* Filter Bar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.marketplace.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <select
            value={selectedCrop}
            onChange={(e) => setSelectedCrop(e.target.value)}
            aria-label={t.marketplace.filterCrop}
            className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="ALL">{t.mandi.allCrops}</option>
            {crops.map((c) => (
              <option key={c} value={c}>
                {getCropDisplayName(c, language)}
              </option>
            ))}
          </select>

          <select
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            aria-label={t.marketplace.filterState}
            className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="ALL">{t.mandi.allStates}</option>
            {states.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={pickupOnly}
              onChange={(e) => setPickupOnly(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-emerald-700 focus:ring-emerald-600"
            />
            <span>{t.marketplace.pickupYes}</span>
          </label>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.actions.resetFilters}</span>
          </button>
        </div>
      </section>

      {/* Buyer Listings Grid */}
      {filteredBuyers.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.marketplace.noResults}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 bg-slate-900 dark:bg-emerald-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            {t.actions.resetFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredBuyers.map((buyer) => {
            const hasSent = sentBuyerIds.has(buyer.id);
            return (
              <article
                key={buyer.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        <span
                          className={
                            buyer.isDemoListing
                              ? 'text-amber-700 dark:text-amber-400 font-semibold'
                              : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          }
                        >
                          {buyer.isDemoListing
                            ? t.marketplace.sampleBadge
                            : t.marketplace.registeredBadge}
                        </span>{' '}
                        · {language === 'hi' ? buyer.organizationTypeHi : buyer.organizationType} ·{' '}
                        {buyer.state}
                      </p>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                        {buyer.buyerName}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>{buyer.location}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t.marketplace.offeredPrice}
                      </p>
                      <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                        {formatInr(buyer.offeredPricePerQuintal)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t.mandi.perQuintal}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">
                        {t.marketplace.requiredCrop}
                      </p>
                      <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                        {getCropDisplayName(buyer.requiredCrop, language)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">
                        {t.marketplace.quantityNeeded}
                      </p>
                      <p className="font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
                        {buyer.quantityQuintals} qtl
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">
                        {t.marketplace.maxMoisture}
                      </p>
                      <p className="font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
                        ≤ {buyer.moistureMaxPercent}%
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <p>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {t.marketplace.qualityNorms}:
                      </span>{' '}
                      {language === 'hi'
                        ? buyer.qualityRequirementsHi
                        : buyer.qualityRequirements}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {t.marketplace.paymentTerms}:
                      </span>{' '}
                      {language === 'hi' ? buyer.paymentTermsHi : buyer.paymentTerms}
                    </p>
                    <p className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <Truck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {buyer.pickupAvailable ? t.marketplace.pickupYes : t.marketplace.pickupNo}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    <span>{buyer.contactPerson}</span>
                    <span className="mx-1.5">·</span>
                    <span className="font-mono">{buyer.demoPhoneMasked}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openOfferModal(buyer)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      hasSent
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        : 'bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-600 text-white'
                    }`}
                  >
                    {hasSent ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t.marketplace.alreadySent}</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>{t.actions.sendOffer}</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Send Produce Offer Modal */}
      {activeBuyer && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="offer-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3
                  id="offer-modal-title"
                  className="text-base font-bold text-slate-900 dark:text-slate-100"
                >
                  {t.marketplace.modalTitle}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {activeBuyer.buyerName} · {getCropDisplayName(activeBuyer.requiredCrop, language)}{' '}
                  · {formatInr(activeBuyer.offeredPricePerQuintal)}/qtl
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveBuyer(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg cursor-pointer"
                aria-label={t.actions.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendOffer} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.marketplace.offerQtyLabel} *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={BLUEPRINT_LIMITS.quantityMax}
                    step="0.5"
                    required
                    value={offerQty}
                    onChange={(e) => setOfferQty(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.marketplace.expectedPriceLabel} *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={BLUEPRINT_LIMITS.priceMax}
                    required
                    value={expectedPrice}
                    onChange={(e) => setExpectedPrice(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t.marketplace.contactPhoneLabel} *
                </label>
                <input
                  type="tel"
                  required
                  maxLength={BLUEPRINT_LIMITS.phoneMax}
                  value={farmerPhone}
                  onChange={(e) => setFarmerPhone(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.marketplace.offerNoteLabel}
                  </label>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {message.length}/{BLUEPRINT_LIMITS.inquiryMessageMax}
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) =>
                    setMessage(e.target.value.slice(0, BLUEPRINT_LIMITS.inquiryMessageMax))
                  }
                  placeholder={t.marketplace.offerNotePlaceholder}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              {offerError && (
                <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                  {offerError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveBuyer(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {sending ? '...' : t.actions.submitOffer}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

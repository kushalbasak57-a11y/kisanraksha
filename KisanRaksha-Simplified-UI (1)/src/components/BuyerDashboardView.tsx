import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Edit3,
  MapPin,
  PackageCheck,
  Plus,
  Send,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { BuyerProfileUpdatePayload, BuyerListingPayload, useApp } from '../context/AppContext';
import {
  BUYER_BUSINESS_TYPES,
  getCropDisplayName,
  INDIAN_STATES,
  MAJOR_CROPS,
} from '../data/demoData';
import { formatInr } from '../lib/estimator';
import { getTranslations, LANGUAGE_OPTIONS } from '../lib/i18n';
import {
  BLUEPRINT_LIMITS,
  BuyerListing,
  BuyerResponseStatus,
  Language,
} from '../types/kisan';

const RESPONSE_STATUSES: BuyerResponseStatus[] = [
  'Pending',
  'Under Review',
  'Accepted',
  'Rejected',
];

export function BuyerDashboardView() {
  const {
    buyerProfile,
    buyerListings,
    buyerInquiries,
    language,
    activeSection,
    setActiveSection,
    updateBuyerProfile,
    createBuyerListing,
    updateBuyerListing,
    deleteBuyerListing,
    respondToFarmerInquiry,
  } = useApp();
  const t = getTranslations(language);

  // Listing create/edit modal state
  const [listingModalOpen, setListingModalOpen] = useState(false);
  const [editingListingId, setEditingListingId] = useState<string | null>(null);
  const [requiredCrop, setRequiredCrop] = useState('Wheat');
  const [quantityQuintals, setQuantityQuintals] = useState('150');
  const [offeredPricePerQuintal, setOfferedPricePerQuintal] = useState('2550');
  const [qualityRequirements, setQualityRequirements] = useState(
    'FAQ clean grain, free from live insects and foreign matter',
  );
  const [moistureMaxPercent, setMoistureMaxPercent] = useState('12');
  const [paymentTerms, setPaymentTerms] = useState(
    'Bank NEFT / UPI within 48 hours of weighbridge receipt',
  );
  const [listingLocation, setListingLocation] = useState(buyerProfile?.location || '');
  const [listingState, setListingState] = useState(buyerProfile?.state || 'Madhya Pradesh');
  const [pickupAvailable, setPickupAvailable] = useState(true);
  const [listingStatus, setListingStatus] = useState<'open' | 'closed'>('open');
  const [listingError, setListingError] = useState('');
  const [savingListing, setSavingListing] = useState(false);

  // Enquiry management state
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<'ALL' | BuyerResponseStatus>('ALL');
  const [draftResponses, setDraftResponses] = useState<
    Record<string, { status: BuyerResponseStatus; note: string }>
  >({});
  const [savingInquiryId, setSavingInquiryId] = useState<string | null>(null);

  // Buyer profile edit form state
  const [businessName, setBusinessName] = useState(buyerProfile?.businessName || '');
  const [phone, setPhone] = useState(buyerProfile?.phone || '');
  const [businessType, setBusinessType] = useState(buyerProfile?.businessType || 'Agro Processor');
  const [location, setLocation] = useState(buyerProfile?.location || '');
  const [stateName, setStateName] = useState(buyerProfile?.state || 'Madhya Pradesh');
  const [contactPerson, setContactPerson] = useState(buyerProfile?.contactPerson || '');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(
    buyerProfile?.preferredLanguage || language,
  );
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!buyerProfile) return;
    setBusinessName(buyerProfile.businessName);
    setPhone(buyerProfile.phone);
    setBusinessType(buyerProfile.businessType);
    setLocation(buyerProfile.location);
    setStateName(buyerProfile.state);
    setContactPerson(buyerProfile.contactPerson);
    setPreferredLanguage(buyerProfile.preferredLanguage);
    if (!listingModalOpen) {
      setListingLocation(buyerProfile.location);
      setListingState(buyerProfile.state);
    }
  }, [buyerProfile, listingModalOpen]);

  useEffect(() => {
    setDraftResponses((prev) => {
      const next = { ...prev };
      for (const inq of buyerInquiries) {
        if (!next[inq.id]) {
          next[inq.id] = {
            status: inq.buyerResponseStatus || 'Pending',
            note: inq.buyerResponseNote || '',
          };
        }
      }
      return next;
    });
  }, [buyerInquiries]);

  const openListingsCount = useMemo(
    () => buyerListings.filter((l) => l.status !== 'closed').length,
    [buyerListings],
  );

  const totalDemandQuintals = useMemo(
    () =>
      buyerListings
        .filter((l) => l.status !== 'closed')
        .reduce((sum, l) => sum + Number(l.quantityQuintals || 0), 0),
    [buyerListings],
  );

  const acceptedEnquiriesCount = useMemo(
    () =>
      buyerInquiries.filter(
        (i) => i.status === 'sent' && i.buyerResponseStatus === 'Accepted',
      ).length,
    [buyerInquiries],
  );

  const filteredInquiries = useMemo(() => {
    return buyerInquiries.filter((inq) => {
      if (inquiryStatusFilter === 'ALL') return true;
      return (inq.buyerResponseStatus || 'Pending') === inquiryStatusFilter;
    });
  }, [buyerInquiries, inquiryStatusFilter]);

  const openNewListingModal = () => {
    setEditingListingId(null);
    setRequiredCrop('Wheat');
    setQuantityQuintals('150');
    setOfferedPricePerQuintal('2550');
    setQualityRequirements('FAQ clean grain, free from live insects and foreign matter');
    setMoistureMaxPercent('12');
    setPaymentTerms('Bank NEFT / UPI within 48 hours of weighbridge receipt');
    setListingLocation(buyerProfile?.location || '');
    setListingState(buyerProfile?.state || 'Madhya Pradesh');
    setPickupAvailable(true);
    setListingStatus('open');
    setListingError('');
    setListingModalOpen(true);
  };

  const openEditListingModal = (item: BuyerListing) => {
    setEditingListingId(item.id);
    setRequiredCrop(item.requiredCrop);
    setQuantityQuintals(String(item.quantityQuintals));
    setOfferedPricePerQuintal(String(item.offeredPricePerQuintal));
    setQualityRequirements(item.qualityRequirements);
    setMoistureMaxPercent(String(item.moistureMaxPercent));
    setPaymentTerms(item.paymentTerms);
    setListingLocation(item.location);
    setListingState(item.state);
    setPickupAvailable(item.pickupAvailable);
    setListingStatus(item.status === 'closed' ? 'closed' : 'open');
    setListingError('');
    setListingModalOpen(true);
  };

  const handleSaveListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setListingError('');
    const qty = Number(quantityQuintals);
    const price = Number(offeredPricePerQuintal);
    const moisture = Number(moistureMaxPercent);

    if (!requiredCrop.trim() || requiredCrop.trim().length < 2) {
      setListingError('Required crop name is mandatory.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0 || qty > BLUEPRINT_LIMITS.quantityMax) {
      setListingError('Quantity must be between 1 and 50,000 quintals.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || price > BLUEPRINT_LIMITS.priceMax) {
      setListingError('Offered price must be greater than 0.');
      return;
    }
    if (qualityRequirements.trim().length < 3) {
      setListingError('Please enter quality requirements.');
      return;
    }
    if (listingLocation.trim().length < 2) {
      setListingError('Procurement location is required.');
      return;
    }

    const payload: BuyerListingPayload = {
      requiredCrop: requiredCrop.trim(),
      quantityQuintals: qty,
      offeredPricePerQuintal: Math.round(price),
      qualityRequirements: qualityRequirements.trim(),
      moistureMaxPercent: Number.isFinite(moisture) ? moisture : 12,
      paymentTerms: paymentTerms.trim(),
      location: listingLocation.trim(),
      state: listingState,
      pickupAvailable,
      status: listingStatus,
    };

    setSavingListing(true);
    try {
      if (editingListingId) {
        await updateBuyerListing(editingListingId, payload);
      } else {
        await createBuyerListing(payload);
      }
      setListingModalOpen(false);
    } catch (err) {
      setListingError(err instanceof Error ? err.message : 'Unable to save listing.');
    } finally {
      setSavingListing(false);
    }
  };

  const handleUpdateInquiry = async (inquiryId: string) => {
    const draft = draftResponses[inquiryId];
    if (!draft) return;
    setSavingInquiryId(inquiryId);
    try {
      await respondToFarmerInquiry(inquiryId, draft.status, draft.note);
    } finally {
      setSavingInquiryId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    if (businessName.trim().length < 2 || location.trim().length < 2) {
      setProfileError('Business name and location are required.');
      return;
    }
    if (!BLUEPRINT_LIMITS.phoneRegex.test(phone.trim())) {
      setProfileError('Enter a valid mobile number (7–20 digits).');
      return;
    }
    setSavingProfile(true);
    try {
      const payload: BuyerProfileUpdatePayload = {
        businessName: businessName.trim(),
        phone: phone.trim(),
        businessType,
        location: location.trim(),
        state: stateName,
        contactPerson: contactPerson.trim() || businessName.trim(),
        preferredLanguage,
      };
      await updateBuyerProfile(payload);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to save business profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  if (!buyerProfile) return null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {buyerProfile.businessType} · {buyerProfile.location}, {buyerProfile.state}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {activeSection === 'buyer-listings'
              ? t.buyer.listingsTitle
              : activeSection === 'buyer-inquiries'
                ? t.buyer.inquiriesTitle
                : activeSection === 'buyer-profile'
                  ? t.nav.buyerProfile
                  : `${t.dashboard.welcome}, ${buyerProfile.businessName}`}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {activeSection === 'buyer-listings'
              ? t.buyer.listingsSub
              : activeSection === 'buyer-inquiries'
                ? t.buyer.inquiriesSub
                : t.buyer.welcomeSub}
          </p>
        </div>

        {(activeSection === 'buyer-dashboard' || activeSection === 'buyer-listings') && (
          <button
            type="button"
            onClick={openNewListingModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.actions.createListing}</span>
          </button>
        )}
      </div>

      {/* Overview KPI Strip */}
      {activeSection === 'buyer-dashboard' && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.buyer.kpiActiveListings}
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                {openListingsCount}{' '}
                <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                  / {buyerListings.length}
                </span>
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.buyer.kpiTotalDemand}
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2 font-mono tabular-nums">
                {totalDemandQuintals.toLocaleString('en-IN')}{' '}
                <span className="text-sm font-sans font-normal text-slate-500 dark:text-slate-400">
                  qtl
                </span>
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.buyer.kpiEnquiries}
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                {buyerInquiries.length}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.buyer.kpiAccepted}
              </p>
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-2 tabular-nums">
                {acceptedEnquiriesCount}
              </p>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Active Listings Summary */}
            <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {t.buyer.listingsTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveSection('buyer-listings')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {t.nav.buyerListings} →
                </button>
              </div>
              {buyerListings.length === 0 ? (
                <p className="text-sm text-slate-600 dark:text-slate-400 py-6 text-center">
                  {t.buyer.noListings}
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {buyerListings.slice(0, 4).map((l) => (
                    <div key={l.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {getCropDisplayName(l.requiredCrop, language)} ·{' '}
                          <span className="font-mono">{l.quantityQuintals} qtl</span>
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {l.location}, {l.state} ·{' '}
                          {l.status === 'closed' ? t.buyer.statusClosed : t.buyer.statusOpen}
                        </p>
                      </div>
                      <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums shrink-0">
                        {formatInr(l.offeredPricePerQuintal)}/qtl
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Enquiries Summary */}
            <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {t.buyer.inquiriesTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveSection('buyer-inquiries')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {t.nav.buyerInquiries} →
                </button>
              </div>
              {buyerInquiries.length === 0 ? (
                <p className="text-sm text-slate-600 dark:text-slate-400 py-6 text-center">
                  {t.buyer.noInquiries}
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {buyerInquiries.slice(0, 4).map((inq) => (
                    <div key={inq.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {inq.farmerName || 'Farmer'} · {getCropDisplayName(inq.cropName, language)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {inq.offeredQuantityQuintals} qtl @ {formatInr(inq.expectedPricePerQuintal)}/qtl
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          inq.buyerResponseStatus === 'Accepted'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : inq.buyerResponseStatus === 'Rejected'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {t.buyerResponseLabels[inq.buyerResponseStatus || 'Pending']}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* Crop Requirement Listings Management */}
      {activeSection === 'buyer-listings' && (
        <section className="space-y-4">
          {buyerListings.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-4">
              <PackageCheck className="w-8 h-8 text-emerald-700 dark:text-emerald-400 mx-auto" />
              <p className="text-sm text-slate-600 dark:text-slate-400">{t.buyer.noListings}</p>
              <button
                type="button"
                onClick={openNewListingModal}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                {t.actions.createListing}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {buyerListings.map((item) => (
                <article
                  key={item.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          {item.status === 'closed' ? t.buyer.statusClosed : t.buyer.statusOpen} ·{' '}
                          {item.state}
                        </p>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                          {getCropDisplayName(item.requiredCrop, language)}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-1">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span>{item.location}</span>
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                          {formatInr(item.offeredPricePerQuintal)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {t.mandi.perQuintal}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">{t.marketplace.quantityNeeded}</p>
                        <p className="font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
                          {item.quantityQuintals} qtl
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">{t.marketplace.maxMoisture}</p>
                        <p className="font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
                          ≤ {item.moistureMaxPercent}%
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">Pickup</p>
                        <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                          {item.pickupAvailable ? 'Farm-gate' : 'Warehouse'}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <p>
                        <strong className="text-slate-800 dark:text-slate-200">
                          {t.buyer.qualityField}:
                        </strong>{' '}
                        {item.qualityRequirements}
                      </p>
                      <p>
                        <strong className="text-slate-800 dark:text-slate-200">
                          {t.buyer.paymentField}:
                        </strong>{' '}
                        {item.paymentTerms}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEditListingModal(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{t.actions.editListing}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBuyerListing(item.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.actions.deleteListing}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Incoming Farmer Enquiries */}
      {activeSection === 'buyer-inquiries' && (
        <section className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center gap-2">
            {(['ALL', ...RESPONSE_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setInquiryStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  inquiryStatusFilter === st
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                }`}
              >
                {st === 'ALL' ? t.profile.allStatuses : t.buyerResponseLabels[st]}
              </button>
            ))}
          </div>

          {filteredInquiries.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
              <Send className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600 dark:text-slate-400">{t.buyer.noInquiries}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredInquiries.map((inq) => {
                const draft = draftResponses[inq.id] || {
                  status: inq.buyerResponseStatus || 'Pending',
                  note: inq.buyerResponseNote || '',
                };
                const withdrawn = inq.status === 'withdrawn';
                return (
                  <article
                    key={inq.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                          <span>{inq.farmerName || 'Farmer'}</span>
                          <span className="text-slate-400">·</span>
                          <span className="text-emerald-700 dark:text-emerald-400">
                            {getCropDisplayName(inq.cropName, language)}
                          </span>
                          {withdrawn && (
                            <>
                              <span className="text-slate-400">·</span>
                              <span className="text-xs font-semibold text-red-700 dark:text-red-400">
                                {t.statusLabels.withdrawn}
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                          {inq.farmerLocation || 'Location on file'} ·{' '}
                          <span className="font-mono text-slate-700 dark:text-slate-300">
                            {inq.farmerPhone}
                          </span>{' '}
                          · {new Date(inq.createdAtIso).toLocaleDateString('en-IN')}
                        </p>
                      </div>

                      <div className="text-left sm:text-right font-mono tabular-nums">
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {inq.offeredQuantityQuintals} qtl @ {formatInr(inq.expectedPricePerQuintal)}/qtl
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {t.buyerResponseLabels[inq.buyerResponseStatus || 'Pending']}
                        </p>
                      </div>
                    </div>

                    {inq.message && (
                      <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 rounded-lg px-3.5 py-2.5">
                        {inq.message}
                      </p>
                    )}

                    {!withdrawn && (
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                        <div className="md:col-span-3">
                          <select
                            value={draft.status}
                            onChange={(e) =>
                              setDraftResponses((prev) => ({
                                ...prev,
                                [inq.id]: {
                                  ...draft,
                                  status: e.target.value as BuyerResponseStatus,
                                },
                              }))
                            }
                            aria-label="Response status"
                            className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          >
                            {RESPONSE_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {t.buyerResponseLabels[st]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="md:col-span-6">
                          <input
                            type="text"
                            maxLength={BLUEPRINT_LIMITS.reviewNoteMax}
                            value={draft.note}
                            onChange={(e) =>
                              setDraftResponses((prev) => ({
                                ...prev,
                                [inq.id]: { ...draft, note: e.target.value },
                              }))
                            }
                            placeholder={t.buyer.responseNotePlaceholder}
                            className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                        </div>
                        <div className="md:col-span-3 flex justify-end">
                          <button
                            type="button"
                            disabled={savingInquiryId === inq.id}
                            onClick={() => handleUpdateInquiry(inq.id)}
                            className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.buyer.updateResponse}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Business Profile Editor */}
      {activeSection === 'buyer-profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5 max-w-3xl"
        >
          <div className="flex items-center gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <span className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {buyerProfile.businessName}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.profile.accountModeServer}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.buyer.businessName} *
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.buyerNameMax}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.profile.phone} *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.phoneMax}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.buyer.businessType} *
              </label>
              <select
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {BUYER_BUSINESS_TYPES.map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.buyer.contactPerson}
              </label>
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.fullNameMax}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.buyer.businessLocation} *
              </label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.locationMax}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.profile.state} *
              </label>
              <select
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.profile.preferredLang}
              </label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as Language)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {profileError && (
            <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
              {profileError}
            </p>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {savingProfile ? '...' : t.actions.saveProfile}
            </button>
          </div>
        </form>
      )}

      {/* Create / Edit Crop Requirement Modal */}
      {listingModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {editingListingId ? t.actions.editListing : t.actions.createListing}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {buyerProfile.businessName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setListingModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg cursor-pointer"
                aria-label={t.actions.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveListing} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.buyer.cropField} *
                  </label>
                  <select
                    value={requiredCrop}
                    onChange={(e) => setRequiredCrop(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {MAJOR_CROPS.map((c) => (
                      <option key={c.name} value={c.name}>
                        {getCropDisplayName(c.name, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.buyer.listingStatusField}
                  </label>
                  <select
                    value={listingStatus}
                    onChange={(e) => setListingStatus(e.target.value as 'open' | 'closed')}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="open">{t.buyer.statusOpen}</option>
                    <option value="closed">{t.buyer.statusClosed}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.buyer.qtyField} *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={BLUEPRINT_LIMITS.quantityMax}
                    required
                    value={quantityQuintals}
                    onChange={(e) => setQuantityQuintals(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.buyer.priceField} *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={BLUEPRINT_LIMITS.priceMax}
                    required
                    value={offeredPricePerQuintal}
                    onChange={(e) => setOfferedPricePerQuintal(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.buyer.locationField} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.locationMax}
                    value={listingLocation}
                    onChange={(e) => setListingLocation(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.buyer.stateField} *
                  </label>
                  <select
                    value={listingState}
                    onChange={(e) => setListingState(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.buyer.moistureField}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="40"
                    step="0.5"
                    value={moistureMaxPercent}
                    onChange={(e) => setMoistureMaxPercent(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pickupAvailable}
                    onChange={(e) => setPickupAvailable(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-emerald-700 focus:ring-emerald-600"
                  />
                  <Truck className="w-3.5 h-3.5 text-slate-400" />
                  <span>{t.buyer.pickupField}</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t.buyer.qualityField} *
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={BLUEPRINT_LIMITS.qualityMax}
                  value={qualityRequirements}
                  onChange={(e) => setQualityRequirements(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t.buyer.paymentField}
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.paymentTermsMax}
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              {listingError && (
                <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                  {listingError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setListingModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingListing}
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {savingListing
                    ? '...'
                    : editingListingId
                      ? t.actions.updateListing
                      : t.actions.createListing}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../supabase';

async function compressImage(file) {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxWidth = 900;
      const scale = Math.min(1, maxWidth / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;

      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        (blob) => {
          resolve(new File([blob], file.name.replace(/\.[^/.]+$/, '.jpg'), { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.7
      );
    };
  });
}

const HERO_SLIDES = [
  ['https://unsplash.com', 'photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1600&q=80'].join('/'),
  ['https://unsplash.com', 'photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1600&q=80'].join('/'),
  ['https://unsplash.com', 'photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1600&q=80'].join('/'),
  ['https://unsplash.com', 'photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1600&q=80'].join('/'),
];
export default function Home() {
  const [listings, setListings] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [showPostForm, setShowPostForm] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);

  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [houseType, setHouseType] = useState('Bedsitter');
  const [rent, setRent] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [file, setFile] = useState(null);

  useEffect(() => {
    fetchListings();
  }, []);

  // Auto-advance hero slideshow every 5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  async function fetchListings() {
    const { data, error } = await supabase
      .from('listings')
      .select('*')
      .eq('is_vacant', true)
      .order('created_at', { ascending: false });

    if (!error) setListings(data);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);

    let cleanPhone = phone.replace(/\s+/g, '').replace('+', '');
    if (cleanPhone.startsWith('0')) {
      cleanPhone = '254' + cleanPhone.slice(1);
    }

    let imageUrl = '';

    if (file) {
      const compressedFile = await compressImage(file);
      const fileName = `${Date.now()}-${compressedFile.name}`;
      const { error: uploadError } = await supabase.storage
        .from('house-photos')
        .upload(fileName, compressedFile);

      if (!uploadError) {
        const { data } = supabase.storage
          .from('house-photos')
          .getPublicUrl(fileName);
        imageUrl = data.publicUrl;
      }
    }

    const { error } = await supabase.from('listings').insert([
      {
        title,
        location,
        house_type: houseType,
        rent: Number(rent),
        phone: cleanPhone,
        owner_pin: pin || '0000',
        image_url: imageUrl,
      },
    ]);

    if (!error) {
      setTitle('');
      setLocation('');
      setRent('');
      setPhone('');
      setPin('');
      setFile(null);
      setShowPostForm(false);
      fetchListings();
    } else {
      alert('Error posting house: ' + error.message);
    }
    setLoading(false);
  }

  async function handleMarkOccupied(house) {
    const enteredPin = prompt('Enter the 4-digit Landlord PIN used when posting this house:');
    if (!enteredPin) return;

    if (enteredPin !== house.owner_pin) {
      alert('Wrong PIN! Only the landlord who posted this house can remove it.');
      return;
    }

    if (house.image_url) {
      const fileName = house.image_url.split('/').pop();
      await supabase.storage.from('house-photos').remove([fileName]);
    }

    const { error } = await supabase.from('listings').delete().eq('id', house.id);
    if (!error) {
      fetchListings();
    } else {
      alert('Error removing house: ' + error.message);
    }
  }

  const filteredListings = listings.filter((item) => {
    const matchesSearch =
      item.location.toLowerCase().includes(search.toLowerCase()) ||
      item.title.toLowerCase().includes(search.toLowerCase());
    const matchesType = typeFilter === 'All' || item.house_type === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <main className="min-h-screen bg-slate-100 text-slate-800">
      {/* HERO SLIDESHOW SECTION */}
      <div className="relative overflow-hidden bg-slate-900">
        {/* Background Slideshow Images */}
        {HERO_SLIDES.map((src, idx) => (
          <img
            key={src}
            src={src}
            alt="Modern rental house"
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
              idx === slideIndex ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}

        {/* Dark Gradient Overlay */}
        <div className="relative z-10 bg-gradient-to-b from-slate-900/75 via-slate-900/60 to-slate-900/80">
          <nav className="max-w-6xl mx-auto px-4 py-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="bg-emerald-500 text-white font-extrabold px-2.5 py-1 rounded-lg text-lg shadow">
                VH
              </span>
              <span className="text-white font-bold text-xl">
                Vacant Houses Finder
              </span>
            </div>

            <button
              onClick={() => setShowPostForm(!showPostForm)}
              className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold px-4 py-2.5 rounded-xl shadow-lg cursor-pointer"
            >
              {showPostForm ? '✕ Close Form' : '+ Post a Vacant House'}
            </button>
          </nav>

          <div className="max-w-4xl mx-auto px-4 pt-10 pb-14 text-center">
            <span className="inline-block bg-white/15 backdrop-blur-sm text-emerald-300 text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full mb-4">
              Direct From Landlords & Caretakers • Zero Agent Fees
            </span>
            <h1 className="text-3xl md:text-5xl font-extrabold text-white mb-4">
              Find Your Next Home Without the Stress
            </h1>
            <p className="text-slate-200 text-base md:text-lg max-w-2xl mx-auto mb-8">
              Browse vacant single rooms, bedsitters, and 1 to 4 bedroom apartments—and chat directly on WhatsApp.
            </p>

            {/* SEARCH & FILTER BAR */}
            <div className="bg-white/95 backdrop-blur-md p-3 rounded-2xl shadow-2xl flex flex-col md:flex-row gap-3">
              <input
                type="text"
                placeholder="Search estate, town, or title (e.g. South B, Kilimani)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="flex-1 bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="All">All House Types</option>
                <option value="Single Room">Single Room</option>
                <option value="Bedsitter">Bedsitter</option>
                <option value="1 Bedroom">1 Bedroom</option>
                <option value="2 Bedroom">2 Bedroom</option>
                <option value="3 Bedroom">3 Bedroom</option>
                <option value="4 Bedroom">4 Bedroom</option>
              </select>
            </div>

            {/* Slideshow Dots */}
            <div className="flex justify-center gap-2 mt-6">
              {HERO_SLIDES.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setSlideIndex(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    idx === slideIndex ? 'w-7 bg-emerald-400' : 'w-2.5 bg-white/50 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div className="max-w-6xl mx-auto px-4 py-10">
        {showPostForm && (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 p-6 md:p-8 rounded-2xl shadow-xl mb-10 grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            <div className="md:col-span-2 border-b pb-3">
              <h2 className="text-2xl font-bold text-slate-800">List a Vacant House</h2>
              <p className="text-sm text-slate-500">Post your vacant house so tenants can contact you directly.</p>
            </div>

            <input
              type="text"
              placeholder="House Title (e.g., Modern 3 Bedroom Apartment)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="border border-slate-300 p-3 rounded-xl"
            />
            <input
              type="text"
              placeholder="Location / Estate (e.g., South B, Westlands)"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              required
              className="border border-slate-300 p-3 rounded-xl"
            />
            <select
              value={houseType}
              onChange={(e) => setHouseType(e.target.value)}
              className="border border-slate-300 p-3 rounded-xl bg-white"
            >
              <option value="Single Room">Single Room</option>
              <option value="Bedsitter">Bedsitter</option>
              <option value="1 Bedroom">1 Bedroom</option>
              <option value="2 Bedroom">2 Bedroom</option>
              <option value="3 Bedroom">3 Bedroom</option>
              <option value="4 Bedroom">4 Bedroom</option>
            </select>
            <input
              type="number"
              placeholder="Monthly Rent (KES)"
              value={rent}
              onChange={(e) => setRent(e.target.value)}
              required
              className="border border-slate-300 p-3 rounded-xl"
            />
            <input
              type="text"
              placeholder="WhatsApp Phone (e.g., 0712345678)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="border border-slate-300 p-3 rounded-xl"
            />
            <input
              type="text"
              maxLength={4}
              placeholder="4-Digit Landlord PIN (to remove later)"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              required
              className="border border-slate-300 p-3 rounded-xl"
            />
            <div className="md:col-span-2">
              <p className="text-xs text-slate-500 mb-1">Upload House Photo (auto-compressed):</p>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files[0])}
                className="w-full border border-slate-300 p-2.5 rounded-xl bg-slate-50"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl md:col-span-2 cursor-pointer"
            >
              {loading ? 'Compressing & Publishing...' : 'Publish Vacant House'}
            </button>
          </form>
        )}

        <h2 className="text-2xl font-bold text-slate-800 mb-6">
          Available Vacant Houses ({filteredListings.length})
        </h2>

        {filteredListings.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
            <p className="text-lg font-semibold text-slate-700 mb-2">No vacant houses match your filter yet</p>
            <p className="text-sm text-slate-500 mb-4">Clear your search or post the first vacant house.</p>
            <button
              onClick={() => setShowPostForm(true)}
              className="bg-emerald-600 text-white font-semibold px-5 py-2.5 rounded-xl cursor-pointer"
            >
              + Post a Vacant House
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredListings.map((house) => {
              const waText = encodeURIComponent(
                `Hi, I saw your vacant ${house.house_type} in ${house.location} on Vacant Houses Finder. Is it still available?`
              );
              const waLink = ['https://wa.me', house.phone].join('/') + `?text=${waText}`;

              return (
                <div key={house.id} className="bg-white rounded-2xl shadow-md overflow-hidden border border-slate-200 flex flex-col">
                  {house.image_url ? (
                    <div
                      className="h-52 w-full bg-cover bg-center"
                      style={{ backgroundImage: `url(${house.image_url})` }}
                    />
                  ) : (
                    <div className="h-52 w-full bg-slate-200 flex items-center justify-center text-slate-500 text-sm">
                      No Photo Uploaded
                    </div>
                  )}

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-bold uppercase bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full">
                          {house.house_type}
                        </span>
                        <span className="text-emerald-700 font-extrabold text-lg">
                          KES {house.rent.toLocaleString()}/mo
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">{house.title}</h3>
                      <p className="text-slate-500 text-sm mt-1">📍 {house.location}</p>
                    </div>

                    <div className="mt-5 flex flex-col gap-2">
                      <a
                        href={waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-center bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl font-semibold"
                      >
                        Chat on WhatsApp
                      </a>
                      <button
                        onClick={() => handleMarkOccupied(house)}
                        className="text-xs text-slate-400 hover:text-red-600 py-1 cursor-pointer"
                      >
                        Mark as Occupied / Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
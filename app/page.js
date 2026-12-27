'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../supabase';

// Shrinks large smartphone photos to ~150KB in the browser before uploading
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

export default function Home() {
  const [listings, setListings] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [showPostForm, setShowPostForm] = useState(false);

  // Form states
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

    // Format Kenyan numbers like 0712... or 0112... to 254712... automatically
    let cleanPhone = phone.replace(/\s+/g, '').replace('+', '');
    if (cleanPhone.startsWith('0')) {
      cleanPhone = '254' + cleanPhone.slice(1);
    }

    let imageUrl = '';

    // 1. Compress & upload photo if selected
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

    // 2. Save house details to database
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
      alert('Wrong PIN! Only the landlord who posted this house can mark it as occupied.');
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

  // High-resolution modern residential apartments background
  const heroBgImage =
    'https://unsplash.com';

  return (
    <main className="min-h-screen bg-slate-100 text-slate-800">
      {/* HERO SECTION WITH RENTAL HOUSES BACKGROUND */}
      <div
        className="relative bg-cover bg-center"
        style={{ backgroundImage: `url(${heroBgImage})` }}
      >
        <div className="bg-gradient-to-b from-slate-900/80 via-slate-900/70 to-slate-900/85">
          {/* Top Navbar */}
          <nav className="max-w-6xl mx-auto px-4 py-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="bg-emerald-500 text-white font-extrabold px-2.5 py-1 rounded-lg text-lg shadow">
                VH
              </span>
              <span className="text-white font-bold text-xl tracking-tight">
                Vacant Houses Finder
              </span>
            </div>

            <button
              onClick={() => setShowPostForm(!showPostForm)}
              className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold px-4 py-2.5 rounded-xl shadow-lg transition cursor-pointer"
            >
              {showPostForm ? '✕ Close Form' : '+ Post a Vacant House'}
            </button>
          </nav>

          {/* Hero Headline & Search Bar */}
          <div className="max-w-4xl mx-auto px-4 pt-10 pb-16 text-center">
            <span className="inline-block bg-white/15 backdrop-blur-sm text-emerald-300 text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full mb-4 border border-white/20">
              Direct From Landlords & Caretakers • Zero Agent Fees
            </span>
            <h1 className="text-3xl md:text-5xl font-extrabold text-white leading-tight mb-4">
              Find Your Next Home Without the Stress
            </h1>
            <p className="text-slate-200 text-base md:text-lg max-w-2xl mx-auto mb-8">
              Browse verified vacant single rooms, bedsitters, and apartments—and chat directly with the landlord on WhatsApp.
            </p>

            {/* Floating Glass Search & Filter Box */}
            <div className="bg-white/95 backdrop-blur-md p-3 rounded-2xl shadow-2xl flex flex-col md:flex-row gap-3">
              <input
                type="text"
                placeholder="Search estate, town, or landmark (e.g. South B, Kilimani, Westlands)..."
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
          </div>
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <div className="max-w-6xl mx-auto px-4 py-10">
        {/* COLLAPSIBLE POST A HOUSE FORM */}
        {showPostForm && (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 p-6 md:p-8 rounded-2xl shadow-xl mb-10 grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            <div className="md:col-span-2 border-b pb-3 mb-1 flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold text-slate-800">List a Vacant House</h2>
                <p className="text-sm text-slate-500">Fill in the details below so house hunters can reach you directly.</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">House Title</label>
              <input
                type="text"
                placeholder="e.g., Spacious Modern 3 Bedroom Apartment"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full border border-slate-300 p-3 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Location / Estate</label>
              <input
                type="text"
                placeholder="e.g., South B, South C, Kileleshwa"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                required
                className="w-full border border-slate-300 p-3 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">House Type</label>
              <select
                value={houseType}
                onChange={(e) => setHouseType(e.target.value)}
   
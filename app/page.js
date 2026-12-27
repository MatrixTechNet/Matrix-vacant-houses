'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../supabase';

export default function Home() {
  const [listings, setListings] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [houseType, setHouseType] = useState('Bedsitter');
  const [rent, setRent] = useState('');
  const [phone, setPhone] = useState('');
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

    let imageUrl = '';

    // 1. Upload photo if selected
    if (file) {
      const fileName = `${Date.now()}-${file.name}`;
      const { error: uploadError } = await supabase.storage
        .from('house-photos')
        .upload(fileName, file);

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
        phone,
        image_url: imageUrl,
      },
    ]);

    if (!error) {
      setTitle('');
      setLocation('');
      setRent('');
      setPhone('');
      setFile(null);
      fetchListings(); // Refresh list
    } else {
      alert('Error posting house: ' + error.message);
    }
    setLoading(false);
  }

  const filteredListings = listings.filter(
    (item) =>
      item.location.toLowerCase().includes(search.toLowerCase()) ||
      item.house_type.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="min-h-screen bg-gray-100 p-4 md:p-8 text-gray-800">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-3xl font-bold text-blue-700 mb-6">Vacant Houses Finder</h1>

        {/* POST A HOUSE FORM */}
        <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow mb-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          <h2 className="text-xl font-semibold md:col-span-2">Post a Vacant House</h2>
          
          <input
            type="text"
            placeholder="Title (e.g., Clean Bedsitter near Gate)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="border p-2 rounded"
          />
          <input
            type="text"
            placeholder="Location / Estate (e.g., South B, Njokerio)"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            required
            className="border p-2 rounded"
          />
          <select
            value={houseType}
            onChange={(e) => setHouseType(e.target.value)}
            className="border p-2 rounded"
          >
            <option value="Single Room">Single Room</option>
            <option value="Bedsitter">Bedsitter</option>
            <option value="1 Bedroom">1 Bedroom</option>
            <option value="2 Bedroom">2 Bedroom</option>
          </select>
          <input
            type="number"
            placeholder="Monthly Rent (KES)"
            value={rent}
            onChange={(e) => setRent(e.target.value)}
            required
            className="border p-2 rounded"
          />
          <input
            type="text"
            placeholder="WhatsApp Phone (e.g., 254712345678)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            className="border p-2 rounded"
          />
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files[0])}
            className="border p-2 rounded"
          />
          <button
            type="submit"
            disabled={loading}
            className="bg-blue-600 text-white font-semibold py-2 px-4 rounded hover:bg-blue-700 md:col-span-2"
          >
            {loading ? 'Posting...' : 'Post Vacant House'}
          </button>
        </form>

        {/* SEARCH BAR */}
        <input
          type="text"
          placeholder="Search by location or house type..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full border bg-white p-3 rounded-lg shadow-sm mb-6"
        />

        {/* LISTINGS GRID */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredListings.map((house) => (
            <div key={house.id} className="bg-white rounded-lg shadow overflow-hidden flex flex-col">
              {house.image_url ? (
                <img src={house.image_url} alt={house.title} className="h-48 w-full object-cover" />
              ) : (
                <div className="h-48 w-full bg-gray-200 flex items-center justify-center text-gray-500">
                  No Photo
                </div>
              )}
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold uppercase bg-blue-100 text-blue-800 px-2 py-1 rounded">
                    {house.house_type}
                  </span>
                  <h3 className="text-lg font-bold mt-2">{house.title}</h3>
                  <p className="text-gray-600 text-sm">{house.location}</p>
                  <p className="text-green-700 font-bold text-lg mt-2">
                    KES {house.rent.toLocaleString()} / mo
                  </p>
                </div>
               <a
                href={"https://wa.me/" + house.phone + "?text=Hi, I saw your vacant " + house.house_type + " in " + house.location + " on Vacant Houses Finder. Is it still available?"}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 block text-center bg-green-600 text-white py-2 rounded font-medium hover:bg-green-700"
                 >
                Chat on WhatsApp
                 </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
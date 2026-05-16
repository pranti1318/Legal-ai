const axios = require('axios');

class GooglePlacesService {
    constructor() {
        this.apiKey = process.env.GOOGLE_PLACES_API_KEY;
        this.baseUrl = 'https://maps.googleapis.com/maps/api/place';
    }

    /**
     * Search for lawyers nearby using Google Places API
     * @param {number} lat - Latitude
     * @param {number} lng - Longitude
     * @param {number} radius - Search radius in meters (default 5000m = 5km)
     * @returns {Array} Array of lawyer results
     */
    async findLawyersNearby(lat, lng, radius = 5000) {
        if (!this.apiKey || this.apiKey === 'YOUR_GOOGLE_PLACES_API_KEY') {
            console.warn('⚠️  Google Places API Key is missing');
            return [];
        }

        try {
            console.log(`🔍 Searching Google Places for lawyers near ${lat},${lng} within ${radius}m`);

            // Use Nearby Search API
            const response = await axios.get(`${this.baseUrl}/nearbysearch/json`, {
                params: {
                    location: `${lat},${lng}`,
                    radius: radius,
                    type: 'lawyer',
                    keyword: 'lawyer attorney legal',
                    key: this.apiKey
                }
            });

            if (response.data.status !== 'OK' && response.data.status !== 'ZERO_RESULTS') {
                console.error('❌ Google Places API Error:', response.data.status, response.data.error_message);
                return [];
            }

            if (!response.data.results || response.data.results.length === 0) {
                console.log('📭 No lawyers found in this area');
                return [];
            }

            console.log(`✅ Found ${response.data.results.length} lawyers from Google Places`);

            // Transform Google Places data to match our schema
            const lawyers = response.data.results.map((place) => ({
                _id: `google_${place.place_id}`,
                isGoogleResult: true,
                user: {
                    name: place.name,
                    avatar: place.photos && place.photos[0] 
                        ? this._getPhotoUrl(place.photos[0].photo_reference)
                        : null
                },
                rating: {
                    average: place.rating || 0,
                    count: place.user_ratings_total || 0
                },
                location: {
                    city: this._extractCity(place.vicinity || place.formatted_address),
                    address: place.vicinity || place.formatted_address || 'Address not available',
                    coordinates: {
                        type: 'Point',
                        coordinates: [
                            place.geometry.location.lng,
                            place.geometry.location.lat
                        ]
                    }
                },
                specializations: this._extractSpecializations(place),
                bio: `Verified listing from Google Places. ${place.types?.join(', ') || 'Legal services'}.`,
                experience: 0,
                hourlyRate: 0,
                isVerified: true,
                phone: null, // Requires Place Details API call
                website: null, // Requires Place Details API call
                businessStatus: place.business_status,
                openNow: place.opening_hours?.open_now,
                googlePlaceId: place.place_id
            }));

            return lawyers;

        } catch (error) {
            console.error('❌ Error fetching from Google Places:', error.message);
            if (error.response) {
                console.error('Google Places API Response Error:', error.response.data);
            }
            return [];
        }
    }

    /**
     * Get detailed information about a specific place
     * @param {string} placeId - Google Place ID
     * @returns {Object} Place details
     */
    async getPlaceDetails(placeId) {
        if (!this.apiKey) {
            console.warn('Google Places API Key is missing');
            return null;
        }

        try {
            const response = await axios.get(`${this.baseUrl}/details/json`, {
                params: {
                    place_id: placeId,
                    fields: 'name,formatted_phone_number,website,opening_hours,reviews,rating,user_ratings_total',
                    key: this.apiKey
                }
            });

            if (response.data.status !== 'OK') {
                console.error('Google Places Details API Error:', response.data.status);
                return null;
            }

            const result = response.data.result;
            return {
                phone: result.formatted_phone_number || null,
                website: result.website || null,
                openingHours: result.opening_hours || null,
                reviews: result.reviews || [],
                rating: result.rating || 0,
                totalRatings: result.user_ratings_total || 0
            };

        } catch (error) {
            console.warn('Error fetching place details:', error.message);
            return null;
        }
    }

    /**
     * Search for lawyers by city name
     * @param {string} cityName - City name to search
     * @param {number} radius - Search radius in meters
     * @returns {Array} Array of lawyer results
     */
    async findLawyersByCity(cityName, radius = 50000) {
        if (!this.apiKey) {
            console.warn('Google Places API Key is missing');
            return [];
        }

        try {
            console.log(`🏙️  Searching for lawyers in ${cityName}`);

            // First, geocode the city to get coordinates
            const geocoded = await this.geocodeCity(cityName);
            if (!geocoded) {
                console.warn(`⚠️  Could not geocode city: ${cityName}`);
                return [];
            }

            // Then search for lawyers near those coordinates
            return await this.findLawyersNearby(geocoded.lat, geocoded.lng, radius);

        } catch (error) {
            console.error('Error searching lawyers by city:', error.message);
            return [];
        }
    }

    /**
     * Geocode a city name to coordinates
     * @param {string} cityName - City name
     * @returns {Object} Coordinates {lat, lng, city, country}
     */
    async geocodeCity(cityName) {
        if (!this.apiKey) {
            console.warn('Google Places API Key is missing');
            return null;
        }

        try {
            console.log(`🌍 Geocoding city: ${cityName}`);

            const response = await axios.get('https://maps.googleapis.com/maps/api/geocode/json', {
                params: {
                    address: cityName,
                    key: this.apiKey
                }
            });

            if (response.data.status !== 'OK' || !response.data.results.length) {
                console.warn(`⚠️  No results found for city: ${cityName}`);
                return null;
            }

            const location = response.data.results[0];
            const coords = location.geometry.location;
            
            const result = {
                lat: coords.lat,
                lng: coords.lng,
                city: this._extractCityFromComponents(location.address_components),
                country: this._extractCountryFromComponents(location.address_components),
                formatted: location.formatted_address
            };

            console.log(`✅ Geocoded to:`, result);
            return result;

        } catch (error) {
            console.error('❌ Error geocoding city:', error.message);
            return null;
        }
    }

    /**
     * Get photo URL from photo reference
     * @param {string} photoReference - Google photo reference
     * @param {number} maxWidth - Maximum width of photo
     * @returns {string} Photo URL
     */
    _getPhotoUrl(photoReference, maxWidth = 400) {
        return `${this.baseUrl}/photo?maxwidth=${maxWidth}&photo_reference=${photoReference}&key=${this.apiKey}`;
    }

    /**
     * Extract city from vicinity or address
     * @param {string} address - Address string
     * @returns {string} City name
     */
    _extractCity(address) {
        if (!address) return 'Unknown';
        
        // Try to extract city from address (usually second-to-last component)
        const parts = address.split(',').map(p => p.trim());
        if (parts.length >= 2) {
            return parts[parts.length - 2];
        }
        return parts[0] || 'Unknown';
    }

    /**
     * Extract city from address components
     * @param {Array} components - Address components from geocoding
     * @returns {string} City name
     */
    _extractCityFromComponents(components) {
        const cityComponent = components.find(c => 
            c.types.includes('locality') || 
            c.types.includes('administrative_area_level_2')
        );
        return cityComponent ? cityComponent.long_name : 'Unknown';
    }

    /**
     * Extract country from address components
     * @param {Array} components - Address components from geocoding
     * @returns {string} Country name
     */
    _extractCountryFromComponents(components) {
        const countryComponent = components.find(c => c.types.includes('country'));
        return countryComponent ? countryComponent.long_name : 'Unknown';
    }

    /**
     * Extract legal specializations from place data
     * @param {Object} place - Google Place object
     * @returns {Array} Array of specializations
     */
    _extractSpecializations(place) {
        const specializations = ['General Practice'];

        // Check business name and types for specialization hints
        const searchText = `${place.name} ${place.types?.join(' ')}`.toLowerCase();

        if (searchText.includes('criminal')) specializations.push('Criminal Law');
        if (searchText.includes('family') || searchText.includes('divorce')) specializations.push('Family Law');
        if (searchText.includes('corporate') || searchText.includes('business')) specializations.push('Corporate Law');
        if (searchText.includes('real estate') || searchText.includes('property')) specializations.push('Real Estate');
        if (searchText.includes('immigration')) specializations.push('Immigration Law');
        if (searchText.includes('tax')) specializations.push('Tax Law');
        if (searchText.includes('employment') || searchText.includes('labor')) specializations.push('Employment Law');
        if (searchText.includes('intellectual property') || searchText.includes('patent')) specializations.push('Intellectual Property');
        if (searchText.includes('personal injury') || searchText.includes('accident')) specializations.push('Personal Injury');

        return [...new Set(specializations)]; // Remove duplicates
    }
}

module.exports = new GooglePlacesService();

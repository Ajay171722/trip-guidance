import React, { useState, useEffect } from 'react';
import { FaArrowRight, FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import './CitySlideshow.css';
import { destinations } from '../data/destinations';
import DestinationImage from './DestinationImage';

const CitySlideshow = ({ onSelectDestination, demoMode = false }) => {
  const [currentSlide, setCurrentSlide] = useState(0);

  const cities = [
    {
      name: 'Delhi',
      image: 'https://images.unsplash.com/photo-1587474260584-136574528ed5',
      description: 'Experience the blend of history and modernity',
      attractions: ['Red Fort', 'Qutub Minar', 'India Gate'] 
    },
    {
      name: 'Jaipur',
      image: 'https://images.unsplash.com/photo-1477587458883-47145ed94245',
      description: 'The Pink City with royal heritage',
      attractions: ['Amber Fort', 'Hawa Mahal', 'City Palace'],
     
    },
    {
      name: 'Varanasi',
      image: 'https://images.unsplash.com/photo-1561359313-0639aad49ca6',
      description: 'The spiritual capital of India',
      attractions: ['Ganges Ghats', 'Kashi Vishwanath', 'Evening Aarti']
    },
    {
      name: 'Agra',
      image: 'https://images.unsplash.com/photo-1548013146-72479768bada',
      description: 'Home to the magnificent Taj Mahal',
      attractions: ['Taj Mahal', 'Agra Fort', 'Fatehpur Sikri']
    },
    {
      name: 'Udaipur',
      image: 'https://images.unsplash.com/photo-1567157577867-05ccb1388e66',
      description: 'The City of Lakes',
      attractions: ['Lake Palace', 'City Palace', 'Lake Pichola']
    },
    {
      name: 'Goa',
      image: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2',
      description: 'Beach paradise of India',
      attractions: ['Calangute Beach', 'Fort Aguada', 'Basilica of Bom Jesus']
    },
    {
      name: 'Rishikesh',
      image: 'https://blog.weekendthrill.com/wp-content/uploads/2017/12/120717_0715_21Placestov6.jpg',
      description: 'Yoga Capital of the World',
      attractions: ['Laxman Jhula', 'River Rafting', 'Beatles Ashram']
    },
    {
      name: 'Mumbai',
      image: 'https://images.unsplash.com/photo-1529253355930-ddbe423a2ac7',
      description: 'The City of Dreams',
      attractions: ['Gateway of India', 'Marine Drive', 'Elephanta Caves']
    },
    {
      name: 'Kochi',
      image: 'https://a.travel-assets.com/findyours-php/viewfinder/images/res70/68000/68100-Cochin.jpg',
      description: 'Queen of the Arabian Sea',
      attractions: ['Chinese Fishing Nets', 'Fort Kochi', 'Mattancherry Palace']
    },
    {
      name: 'Amritsar',
      image: 'https://www.worldatlas.com/upload/2f/2a/83/shutterstock-725535832.jpg',
      description: 'The Golden City',
      attractions: ['Golden Temple', 'Wagah Border', 'Jallianwala Bagh']
    },
    {
      name: 'Shimla',
      image: 'https://www.indiantempletour.com/wp-content/uploads/2022/08/shimla-1.jpg',
      description: 'Queen of Hill Stations',
      attractions: ['Mall Road', 'Ridge', 'Jakhu Temple'],
      bestTime: 'March to June',
      knownFor: ['Colonial Architecture', 'Toy Train', 'Snow Sports']
    },
    {
      name: 'Manali',
      image: 'http://image3.mouthshut.com/images/Restaurant/Photo/-44272_8285.jpg',
      description: 'Adventure Sports Paradise',
      attractions: ['Rohtang Pass', 'Solang Valley', 'Hadimba Temple'],
      bestTime: 'October to June',
      knownFor: ['Skiing', 'River Rafting', 'Trekking']
    },
    {
      name: 'Ooty',
      image: 'http://blog.rideally.com/wp-content/uploads/2022/05/Ooty.jpg',
      description: 'The Queen of Nilgiris',
      attractions: ['Botanical Gardens', 'Nilgiri Mountain Railway', 'Ooty Lake'],
      bestTime: 'October to June',
      knownFor: ['Tea Gardens', 'Colonial Heritage', 'Pleasant Weather']
    },
    {
      name: "Kolkata",
      image: "https://www.mistay.in/travel-blog/content/images/size/w2000/2021/08/Roam-around-the-top-7-historical-monuments-of-Kolkata-I-MiStay.jpeg",
      description: "The City of Joy",
      attractions: ["Victoria Memorial", "Howrah Bridge", "Dakshineswar Kali Temple"],
      bestTime: "October to March",
      knownFor: ["Colonial Architecture", "Cultural Festivals", "Street Food"]
    },
    {
      name: "Hyderabad",
      image: "https://www.hyderabadtourism.travel/images/v2/header-places/chowmahalla-palace-hyderabad-tourism-entryfee-timings-reviews-header.jpg",
      description: "The City of Pearls",
      attractions: ["Charminar", "Golconda Fort", "Ramoji Film City"],
      bestTime: "October to February",
      knownFor: ["Biryani", "Historical Monuments", "IT Hub"]
    },
    {
      name: "Mysore",
      image: "https://photographylife.com/wp-content/uploads/2015/07/DP2M0153c.jpg",
      description: "The Cultural Capital of Karnataka",
      attractions: ["Mysore Palace", "Chamundi Hills", "Brindavan Gardens"],
      bestTime: "October to March",
      knownFor: ["Mysore Dasara", "Silk Sarees", "Sandalwood"]
    },
    {
      name: "Coorg",
      image: "https://www.tripsavvy.com/thmb/lLR8zWSkhOBI52i2afnsVfQPM2U=/2114x1418/filters:no_upscale():max_bytes(150000):strip_icc()/GettyImages-525552511-59edb25a22fa3a0011cd1296.jpg",
      description: "The Scotland of India",
      attractions: ["Abbey Falls", "Raja's Seat", "Dubare Elephant Camp"],
      bestTime: "October to May",
      knownFor: ["Coffee Plantations", "Scenic Landscapes", "Trekking"]
    },
    {
      name: "Leh-Ladakh",
      image: "https://adventourist.in/travel-blog/wp-content/uploads/2020/10/Leh-Ladakh-Scenic-Beauty-1024x683.jpeg",
      description: "The Land of High Passes",
      attractions: ["Pangong Lake", "Magnetic Hill", "Nubra Valley"],
      bestTime: "May to September",
      knownFor: ["Breathtaking Landscapes", "Monasteries", "Adventure Sports"]
    }
  ].filter((city) => destinations[city.name]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prevSlide) => 
        prevSlide === cities.length - 1 ? 0 : prevSlide + 1
      );
    }, 5000);

    return () => clearInterval(timer);
  }, [cities.length]);

  const nextSlide = () => {
    setCurrentSlide((prevSlide) => 
      prevSlide === cities.length - 1 ? 0 : prevSlide + 1
    );
  };

  const prevSlide = () => {
    setCurrentSlide((prevSlide) => 
      prevSlide === 0 ? cities.length - 1 : prevSlide - 1
    );
  };

  return (
    <div className="slideshow-container">
      <div className="slides">
        {cities.map((city, index) => (
          <div 
            key={index}
            className={`slide ${index === currentSlide ? 'active' : ''}`}
            style={{ transform: `translateX(${100 * (index - currentSlide)}%)` }}
          >
            <DestinationImage src={city.image} alt={city.name} query={`${city.name}, India`} category="destination" demoMode={demoMode} />
            <div className="slide-content">
              <span className="slide-kicker">A PLACE TO DISCOVER</span>
              <h2>{city.name}</h2>
              <p>{city.description}</p>
              <div className="city-details">
                <div className="attractions">
                  <h3>Top Attractions</h3>
                  <ul>
                    {city.attractions?.map((attraction, i) => (
                      <li key={i}>{attraction}</li>
                    ))}
                  </ul>
                </div>
                
                {city.bestRestaurants && (
                  <div className="dining">
                    <h3>Best Restaurants</h3>
                    <ul>
                      {city.bestRestaurants.map((restaurant, i) => (
                        <li key={i}>
                          {restaurant.name} - {restaurant.cuisine} ({restaurant.priceRange})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {city.topHotels && (
                  <div className="accommodation">
                    <h3>Where to Stay</h3>
                    <ul>
                      {city.topHotels.map((hotel, i) => (
                        <li key={i}>
                          {hotel.name} - {hotel.category} ({hotel.priceRange})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {city.activities && (
                  <div className="activities">
                    <h3>Things to Do</h3>
                    <ul>
                      {city.activities.map((activity, i) => (
                        <li key={i}>
                          {activity.name} - {activity.cost}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {city.budgetInfo && (
                  <div className="budget-guide">
                    <h3>Budget Guide</h3>
                    <ul>
                      <li>Budget: {city.budgetInfo.budget}</li>
                      <li>Moderate: {city.budgetInfo.moderate}</li>
                      <li>Luxury: {city.budgetInfo.luxury}</li>
                    </ul>
                  </div>
                )}
              </div>
              <button className="slide-plan-button" type="button" onClick={() => onSelectDestination?.(city.name)}>
                Plan a trip to {city.name} <FaArrowRight aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>
      
      <button className="slide-btn prev" type="button" aria-label="Previous destination" onClick={prevSlide}>
        <FaChevronLeft aria-hidden="true" />
      </button>
      <button className="slide-btn next" type="button" aria-label="Next destination" onClick={nextSlide}>
        <FaChevronRight aria-hidden="true" />
      </button>
      
      <div className="slide-dots" aria-label="Choose a destination">
        {cities.map((city, index) => (
          <button
            type="button"
            key={index}
            className={`dot ${index === currentSlide ? 'active' : ''}`}
            aria-label={`Show ${city.name}`}
            aria-current={index === currentSlide ? 'true' : undefined}
            onClick={() => setCurrentSlide(index)}
          />
        ))}
      </div>
    </div>
  );
};

export default CitySlideshow; 
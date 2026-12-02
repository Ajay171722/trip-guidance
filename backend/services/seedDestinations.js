const Destination = require('../models/Destination');
const destinationCatalog = require('../data/destinationCatalog');

const seedDestinations = async () => {
  const operations = destinationCatalog.map((destination) => {
    const {
      slug, name, country, region, description, image,
      places, hotels, restaurants, experiences
    } = destination;

    return {
      updateOne: {
        filter: {
          $or: [
            { slug },
            { name, country }
          ]
        },
        update: {
          $set: {
            ...(destination.city ? { city: destination.city } : {}),
            ...(destination.coordinates ? { coordinates: destination.coordinates } : {})
          },
          $addToSet: {
            attractions: { $each: destination.attractions || [] },
            thingsToDo: { $each: destination.thingsToDo || [] },
            nearbyAttractions: { $each: destination.nearbyAttractions || [] },
            localFoods: { $each: destination.localFoods || [] },
            travelTips: { $each: destination.travelTips || [] },
            officialLinks: { $each: destination.officialLinks || [] }
          },
          $setOnInsert: {
            slug, name, country, region, description, image,
            historicalBackground: destination.historicalBackground,
            culturalImportance: destination.culturalImportance,
            whyFamous: destination.whyFamous,
            bestTime: destination.bestTime,
            openingHours: destination.openingHours,
            entryFees: destination.entryFees,
            visitDuration: destination.visitDuration,
            transportation: destination.transportation,
            nearestAirportOrRailway: destination.nearestAirportOrRailway,
            estimatedDailyExpenses: destination.estimatedDailyExpenses,
            places, hotels, restaurants, experiences
          }
        },
        upsert: true
      }
    };
  });

  await Destination.bulkWrite(operations, { ordered: false });
};

module.exports = seedDestinations;
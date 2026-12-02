import { PrismaClient, BusinessUnit } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  console.log("🌱 Démarrage du seed des versions BYD...")

  const currentYear = new Date().getFullYear()

  // BYD Song Plus - Version Premium
  console.log("🚗 Création BYD Song Plus Premium...")
  const songPlusPremium = await prisma.vehicleVersion.upsert({
    where: {
      brand_model_version_year: {
        brand: "BYD",
        model: "Song Plus",
        version: "Premium",
        year: currentYear,
      },
    },
    update: {},
    create: {
      brand: "BYD",
      model: "Song Plus",
      year: currentYear,
      version: "Premium",
      description: "SUV compact électrique avec technologie Blade Battery, autonomie WLTP de 500 km",
      basePrice: 35000,
      currency: "USD",
      technicalInfo: {
        general: {
          brand: "BYD",
          model: "Song Plus",
          year: currentYear,
          weight: 1950,
          dimensions: {
            length: 4705,
            width: 1890,
            height: 1680,
            wheelbase: 2765,
          },
        },
        engine: {
          type: "electrique",
          power: 150,
          torque: 310,
          fuelConsumption: {
            electric: 15.5,
          },
          co2Emissions: 0,
        },
        transmission: {
          type: "Automatique",
          driveType: "AWD",
        },
        performance: {
          topSpeed: 180,
          acceleration0to100: 7.9,
        },
        body: {
          type: "SUV",
          doors: 5,
          seats: 5,
          availableColors: ["Blanc", "Noir", "Gris", "Bleu", "Rouge"],
          interiorColor: "Noir",
        },
        electric: {
          batteryCapacity: 82.5,
          batteryType: "LFP (Lithium Fer Phosphate)",
          batteryVoltage: 400,
          range: {
            wltp: 500,
            combined: 480,
          },
          chargingTime: {
            slow: 8,
            rapid: 30,
          },
          chargingPower: {
            ac: 7,
            dc: 80,
          },
          chargingPort: "Type 2 (Mennekes)",
          motorPower: 150,
          motorTorque: 310,
          numberOfMotors: 1,
          regenerativeBraking: true,
        },
        eligibility: {
          eligibleFCR: true,
          eligibleFamilyProgram: false,
          isElectric: true,
          isPlugInHybrid: false,
        },
        onboardSystems: {
          infotainment: {
            screenSize: 15.6,
            operatingSystem: "Propriétaire",
            usbPorts: 4,
            wifiHotspot: true,
            wirelessCharging: true,
            soundSystem: {
              brand: "BYD",
              speakers: 8,
            },
          },
          comfortOptions: {
            climateControl: "automatic_dual_zone",
            heatedSeats: true,
            ventilatedSeats: true,
            sunroof: "panoramic",
          },
          lighting: {
            headlightType: "led",
            adaptiveHeadlights: true,
            ambientLighting: true,
          },
        },
        additionalDetails: {
          capacities: {
            trunk: 470,
            maxPayload: 500,
          },
          certifications: {
            euroStandard: "Euro 6",
            safetyRating: "5 étoiles",
          },
        },
      },
      pricingInfo: {
        exwPrice: 30000,
        fobPrice: 32000,
        cifPrice: 35000,
        margin: 5000,
        tunisianFeesByRegime: {
          treEvPhev: {
            totalCostTND: 15000,
            showToClient: true,
          },
        },
      },
      isActive: true,
    },
  })

  // BYD Song Plus - Version Sport
  console.log("🚗 Création BYD Song Plus Sport...")
  const songPlusSport = await prisma.vehicleVersion.upsert({
    where: {
      brand_model_version_year: {
        brand: "BYD",
        model: "Song Plus",
        version: "Sport",
        year: currentYear,
      },
    },
    update: {},
    create: {
      brand: "BYD",
      model: "Song Plus",
      year: currentYear,
      version: "Sport",
      description: "Version sportive avec performances améliorées et finitions premium",
      basePrice: 38000,
      currency: "USD",
      technicalInfo: {
        general: {
          brand: "BYD",
          model: "Song Plus",
          year: currentYear,
          weight: 1980,
          dimensions: {
            length: 4705,
            width: 1890,
            height: 1680,
            wheelbase: 2765,
          },
        },
        engine: {
          type: "electrique",
          power: 200,
          torque: 350,
          fuelConsumption: {
            electric: 16.2,
          },
          co2Emissions: 0,
        },
        transmission: {
          type: "Automatique",
          driveType: "AWD",
        },
        performance: {
          topSpeed: 200,
          acceleration0to100: 6.5,
        },
        body: {
          type: "SUV",
          doors: 5,
          seats: 5,
          availableColors: ["Noir", "Gris", "Rouge", "Bleu"],
          interiorColor: "Noir",
        },
        electric: {
          batteryCapacity: 82.5,
          batteryType: "LFP (Lithium Fer Phosphate)",
          batteryVoltage: 400,
          range: {
            wltp: 480,
            combined: 460,
          },
          chargingTime: {
            slow: 8,
            rapid: 30,
          },
          chargingPower: {
            ac: 7,
            dc: 80,
          },
          chargingPort: "Type 2 (Mennekes)",
          motorPower: 200,
          motorTorque: 350,
          numberOfMotors: 2,
          regenerativeBraking: true,
        },
        eligibility: {
          eligibleFCR: true,
          eligibleFamilyProgram: false,
          isElectric: true,
          isPlugInHybrid: false,
        },
        onboardSystems: {
          infotainment: {
            screenSize: 15.6,
            operatingSystem: "Propriétaire",
            usbPorts: 4,
            wifiHotspot: true,
            wirelessCharging: true,
            soundSystem: {
              brand: "BYD Premium",
              speakers: 12,
            },
          },
          comfortOptions: {
            climateControl: "automatic_dual_zone",
            heatedSeats: true,
            ventilatedSeats: true,
            massageSeats: true,
            sunroof: "panoramic",
          },
          lighting: {
            headlightType: "matrix_led",
            adaptiveHeadlights: true,
            ambientLighting: true,
          },
        },
        additionalDetails: {
          capacities: {
            trunk: 470,
            maxPayload: 500,
          },
          certifications: {
            euroStandard: "Euro 6",
            safetyRating: "5 étoiles",
          },
        },
      },
      pricingInfo: {
        exwPrice: 33000,
        fobPrice: 35000,
        cifPrice: 38000,
        margin: 6000,
        tunisianFeesByRegime: {
          treEvPhev: {
            totalCostTND: 16000,
            showToClient: true,
          },
        },
      },
      isActive: true,
    },
  })

  // BYD Tang - Version DM-i (PHEV)
  console.log("🚗 Création BYD Tang DM-i...")
  const tangDMi = await prisma.vehicleVersion.upsert({
    where: {
      brand_model_version_year: {
        brand: "BYD",
        model: "Tang",
        version: "DM-i",
        year: currentYear,
      },
    },
    update: {},
    create: {
      brand: "BYD",
      model: "Tang",
      year: currentYear,
      version: "DM-i",
      description: "SUV 7 places hybride rechargeable avec technologie DM-i, autonomie électrique de 252 km",
      basePrice: 42000,
      currency: "USD",
      technicalInfo: {
        general: {
          brand: "BYD",
          model: "Tang",
          year: currentYear,
          weight: 2290,
          dimensions: {
            length: 4870,
            width: 1950,
            height: 1725,
            wheelbase: 2820,
          },
        },
        engine: {
          type: "phev",
          displacement: 1497,
          cylinders: 4,
          power: 102,
          torque: 231,
          fuelConsumption: {
            urban: 5.3,
            combined: 4.5,
            electric: 18.2,
          },
          co2Emissions: 102,
          hybridMode: {
            electricRange: 252,
            combinedPower: 431,
            batteryCapacity: 45.8,
          },
        },
        transmission: {
          type: "Automatique",
          driveType: "AWD",
        },
        performance: {
          topSpeed: 180,
          acceleration0to100: 4.3,
        },
        body: {
          type: "SUV",
          doors: 5,
          seats: 7,
          availableColors: ["Blanc", "Noir", "Gris", "Argent", "Bleu"],
          interiorColor: "Beige",
        },
        electric: {
          batteryCapacity: 45.8,
          batteryType: "LFP (Lithium Fer Phosphate)",
          batteryVoltage: 400,
          range: {
            wltp: 252,
            combined: 230,
          },
          chargingTime: {
            slow: 3.5,
            rapid: 20,
          },
          chargingPower: {
            ac: 7,
            dc: 80,
          },
          chargingPort: "Type 2 (Mennekes)",
          motorPower: 360,
          motorTorque: 675,
          numberOfMotors: 2,
          regenerativeBraking: true,
        },
        eligibility: {
          eligibleFCR: true,
          eligibleFamilyProgram: false,
          isElectric: false,
          isPlugInHybrid: true,
        },
        onboardSystems: {
          adas: {
            adaptiveCruiseControl: true,
            laneKeepingAssist: true,
            blindSpotDetection: true,
            automaticEmergencyBraking: true,
            trafficSignRecognition: true,
            automaticParking: true,
            _360Camera: true,
            headUpDisplay: true,
          },
          infotainment: {
            screenSize: 15.6,
            operatingSystem: "Propriétaire",
            usbPorts: 6,
            wifiHotspot: true,
            wirelessCharging: true,
            voiceControl: true,
            soundSystem: {
              brand: "Dynaudio",
              speakers: 12,
            },
          },
          comfortOptions: {
            climateControl: "automatic_tri_zone",
            heatedSeats: true,
            ventilatedSeats: true,
            massageSeats: true,
            heatedSteeringWheel: true,
            sunroof: "panoramic",
          },
          lighting: {
            headlightType: "matrix_led",
            adaptiveHeadlights: true,
            ambientLighting: true,
          },
        },
        additionalDetails: {
          capacities: {
            fuelTank: 53,
            trunk: 235,
            maxPayload: 600,
          },
          certifications: {
            euroStandard: "Euro 6",
            safetyRating: "5 étoiles",
          },
        },
      },
      pricingInfo: {
        exwPrice: 37000,
        fobPrice: 39000,
        cifPrice: 42000,
        margin: 6500,
        tunisianFeesByRegime: {
          treEvPhev: {
            totalCostTND: 19500,
            showToClient: true,
          },
        },
      },
      isActive: true,
    },
  })

  // BYD Tang - Version Premium
  console.log("🚗 Création BYD Tang Premium...")
  const tangPremium = await prisma.vehicleVersion.upsert({
    where: {
      brand_model_version_year: {
        brand: "BYD",
        model: "Tang",
        version: "Premium",
        year: currentYear,
      },
    },
    update: {},
    create: {
      brand: "BYD",
      model: "Tang",
      year: currentYear,
      version: "Premium",
      description: "SUV 7 places électrique haut de gamme avec technologie Blade Battery, autonomie WLTP de 520 km",
      basePrice: 45000,
      currency: "USD",
      technicalInfo: {
        general: {
          brand: "BYD",
          model: "Tang",
          year: currentYear,
          weight: 2390,
          dimensions: {
            length: 4870,
            width: 1950,
            height: 1725,
            wheelbase: 2820,
          },
        },
        engine: {
          type: "electrique",
          power: 380,
          torque: 680,
          fuelConsumption: {
            electric: 18.5,
          },
          co2Emissions: 0,
        },
        transmission: {
          type: "Automatique",
          driveType: "AWD",
        },
        performance: {
          topSpeed: 180,
          acceleration0to100: 4.4,
        },
        body: {
          type: "SUV",
          doors: 5,
          seats: 7,
          availableColors: ["Blanc", "Noir", "Gris", "Argent", "Bleu"],
          interiorColor: "Beige",
        },
        electric: {
          batteryCapacity: 108.8,
          batteryType: "LFP (Lithium Fer Phosphate)",
          batteryVoltage: 400,
          range: {
            wltp: 520,
            combined: 500,
          },
          chargingTime: {
            slow: 10,
            rapid: 35,
          },
          chargingPower: {
            ac: 7,
            dc: 110,
          },
          chargingPort: "Type 2 (Mennekes)",
          motorPower: 380,
          motorTorque: 680,
          numberOfMotors: 2,
          regenerativeBraking: true,
        },
        eligibility: {
          eligibleFCR: true,
          eligibleFamilyProgram: false,
          isElectric: true,
          isPlugInHybrid: false,
        },
        onboardSystems: {
          adas: {
            adaptiveCruiseControl: true,
            laneKeepingAssist: true,
            blindSpotDetection: true,
            automaticEmergencyBraking: true,
            trafficSignRecognition: true,
            automaticParking: true,
            _360Camera: true,
            headUpDisplay: true,
          },
          infotainment: {
            screenSize: 15.6,
            operatingSystem: "Propriétaire",
            usbPorts: 6,
            wifiHotspot: true,
            wirelessCharging: true,
            voiceControl: true,
            soundSystem: {
              brand: "Dynaudio",
              speakers: 12,
            },
          },
          comfortOptions: {
            climateControl: "automatic_tri_zone",
            heatedSeats: true,
            ventilatedSeats: true,
            massageSeats: true,
            heatedSteeringWheel: true,
            sunroof: "panoramic",
          },
          lighting: {
            headlightType: "matrix_led",
            adaptiveHeadlights: true,
            ambientLighting: true,
          },
        },
        additionalDetails: {
          capacities: {
            trunk: 235,
            maxPayload: 600,
          },
          certifications: {
            euroStandard: "Euro 6",
            safetyRating: "5 étoiles",
          },
        },
      },
      pricingInfo: {
        exwPrice: 40000,
        fobPrice: 42000,
        cifPrice: 45000,
        margin: 7000,
        tunisianFeesByRegime: {
          treEvPhev: {
            totalCostTND: 20000,
            showToClient: true,
          },
        },
      },
      isActive: true,
    },
  })

  // BYD Qin Plus - Version Premium
  console.log("🚗 Création BYD Qin Plus Premium...")
  const qinPlusPremium = await prisma.vehicleVersion.upsert({
    where: {
      brand_model_version_year: {
        brand: "BYD",
        model: "Qin Plus",
        version: "Premium",
        year: currentYear,
      },
    },
    update: {},
    create: {
      brand: "BYD",
      model: "Qin Plus",
      year: currentYear,
      version: "Premium",
      description: "Berline compacte électrique avec technologie Blade Battery, autonomie WLTP de 600 km",
      basePrice: 28000,
      currency: "USD",
      technicalInfo: {
        general: {
          brand: "BYD",
          model: "Qin Plus",
          year: currentYear,
          weight: 1650,
          dimensions: {
            length: 4765,
            width: 1837,
            height: 1495,
            wheelbase: 2718,
          },
        },
        engine: {
          type: "electrique",
          power: 100,
          torque: 180,
          fuelConsumption: {
            electric: 12.5,
          },
          co2Emissions: 0,
        },
        transmission: {
          type: "Automatique",
          driveType: "2WD",
        },
        performance: {
          topSpeed: 150,
          acceleration0to100: 9.0,
        },
        body: {
          type: "Berline",
          doors: 4,
          seats: 5,
          availableColors: ["Blanc", "Noir", "Gris", "Bleu", "Rouge", "Vert"],
          interiorColor: "Noir",
        },
        electric: {
          batteryCapacity: 60.48,
          batteryType: "LFP (Lithium Fer Phosphate)",
          batteryVoltage: 400,
          range: {
            wltp: 600,
            combined: 580,
          },
          chargingTime: {
            slow: 7,
            rapid: 30,
          },
          chargingPower: {
            ac: 7,
            dc: 60,
          },
          chargingPort: "Type 2 (Mennekes)",
          motorPower: 100,
          motorTorque: 180,
          numberOfMotors: 1,
          regenerativeBraking: true,
        },
        eligibility: {
          eligibleFCR: true,
          eligibleFamilyProgram: false,
          isElectric: true,
          isPlugInHybrid: false,
        },
        onboardSystems: {
          infotainment: {
            screenSize: 12.8,
            operatingSystem: "Propriétaire",
            usbPorts: 4,
            wifiHotspot: true,
            wirelessCharging: true,
            soundSystem: {
              brand: "BYD",
              speakers: 6,
            },
          },
          comfortOptions: {
            climateControl: "automatic_single_zone",
            heatedSeats: false,
            ventilatedSeats: false,
            sunroof: "none",
          },
          lighting: {
            headlightType: "led",
            adaptiveHeadlights: false,
            ambientLighting: false,
          },
        },
        additionalDetails: {
          capacities: {
            trunk: 450,
            maxPayload: 400,
          },
          certifications: {
            euroStandard: "Euro 6",
            safetyRating: "5 étoiles",
          },
        },
      },
      pricingInfo: {
        exwPrice: 24000,
        fobPrice: 25500,
        cifPrice: 28000,
        margin: 4000,
        tunisianFeesByRegime: {
          treEvPhev: {
            totalCostTND: 12000,
            showToClient: true,
          },
        },
      },
      isActive: true,
    },
  })

  // BYD Qin Plus - Version PHEV (Plug-in Hybrid)
  console.log("🚗 Création BYD Qin Plus PHEV...")
  const qinPlusPHEV = await prisma.vehicleVersion.upsert({
    where: {
      brand_model_version_year: {
        brand: "BYD",
        model: "Qin Plus",
        version: "PHEV",
        year: currentYear,
      },
    },
    update: {},
    create: {
      brand: "BYD",
      model: "Qin Plus",
      year: currentYear,
      version: "PHEV",
      description: "Berline compacte hybride rechargeable avec autonomie électrique de 120 km",
      basePrice: 26000,
      currency: "USD",
      technicalInfo: {
        general: {
          brand: "BYD",
          model: "Qin Plus",
          year: currentYear,
          weight: 1720,
          dimensions: {
            length: 4765,
            width: 1837,
            height: 1495,
            wheelbase: 2718,
          },
        },
        engine: {
          type: "phev",
          displacement: 1497,
          cylinders: 4,
          power: 110,
          torque: 135,
          fuelConsumption: {
            urban: 4.5,
            combined: 3.8,
            electric: 13.5,
          },
          co2Emissions: 85,
          hybridMode: {
            electricRange: 120,
            combinedPower: 197,
            batteryCapacity: 18.32,
          },
        },
        transmission: {
          type: "Automatique",
          driveType: "2WD",
        },
        performance: {
          topSpeed: 185,
          acceleration0to100: 7.3,
        },
        body: {
          type: "Berline",
          doors: 4,
          seats: 5,
          availableColors: ["Blanc", "Noir", "Gris", "Bleu", "Rouge"],
          interiorColor: "Noir",
        },
        electric: {
          batteryCapacity: 18.32,
          batteryType: "LFP (Lithium Fer Phosphate)",
          batteryVoltage: 400,
          range: {
            wltp: 120,
            combined: 110,
          },
          chargingTime: {
            slow: 2.5,
            rapid: 30,
          },
          chargingPower: {
            ac: 3.3,
            dc: 18,
          },
          chargingPort: "Type 2 (Mennekes)",
          motorPower: 132,
          motorTorque: 316,
          numberOfMotors: 1,
          regenerativeBraking: true,
        },
        eligibility: {
          eligibleFCR: true,
          eligibleFamilyProgram: false,
          isElectric: false,
          isPlugInHybrid: true,
        },
        onboardSystems: {
          infotainment: {
            screenSize: 12.8,
            operatingSystem: "Propriétaire",
            usbPorts: 4,
            wifiHotspot: true,
            wirelessCharging: true,
            soundSystem: {
              brand: "BYD",
              speakers: 6,
            },
          },
          comfortOptions: {
            climateControl: "automatic_single_zone",
            heatedSeats: false,
            ventilatedSeats: false,
            sunroof: "none",
          },
          lighting: {
            headlightType: "led",
            adaptiveHeadlights: false,
            ambientLighting: false,
          },
        },
        additionalDetails: {
          capacities: {
            fuelTank: 48,
            trunk: 450,
            maxPayload: 400,
          },
          certifications: {
            euroStandard: "Euro 6",
            safetyRating: "5 étoiles",
          },
        },
      },
      pricingInfo: {
        exwPrice: 22000,
        fobPrice: 23500,
        cifPrice: 26000,
        margin: 4500,
        tunisianFeesByRegime: {
          treEvPhev: {
            totalCostTND: 13000,
            showToClient: true,
          },
        },
      },
      isActive: true,
    },
  })

  // BYD Han - Version Premium
  console.log("🚗 Création BYD Han Premium...")
  const hanPremium = await prisma.vehicleVersion.upsert({
    where: {
      brand_model_version_year: {
        brand: "BYD",
        model: "Han",
        version: "Premium",
        year: currentYear,
      },
    },
    update: {},
    create: {
      brand: "BYD",
      model: "Han",
      year: currentYear,
      version: "Premium",
      description: "Berline électrique premium avec technologie Blade Battery, autonomie WLTP de 605 km",
      basePrice: 42000,
      currency: "USD",
      technicalInfo: {
        general: {
          brand: "BYD",
          model: "Han",
          year: currentYear,
          weight: 2020,
          dimensions: {
            length: 4995,
            width: 1910,
            height: 1495,
            wheelbase: 2920,
          },
        },
        engine: {
          type: "electrique",
          power: 363,
          torque: 680,
          fuelConsumption: {
            electric: 14.5,
          },
          co2Emissions: 0,
        },
        transmission: {
          type: "Automatique",
          driveType: "AWD",
        },
        performance: {
          topSpeed: 185,
          acceleration0to100: 3.9,
        },
        body: {
          type: "Berline",
          doors: 4,
          seats: 5,
          availableColors: ["Blanc", "Noir", "Gris", "Argent", "Bleu", "Rouge"],
          interiorColor: "Beige",
        },
        electric: {
          batteryCapacity: 85.4,
          batteryType: "LFP (Lithium Fer Phosphate)",
          batteryVoltage: 400,
          range: {
            wltp: 605,
            combined: 580,
          },
          chargingTime: {
            slow: 8,
            rapid: 25,
          },
          chargingPower: {
            ac: 7,
            dc: 120,
          },
          chargingPort: "Type 2 (Mennekes)",
          motorPower: 363,
          motorTorque: 680,
          numberOfMotors: 2,
          regenerativeBraking: true,
        },
        eligibility: {
          eligibleFCR: true,
          eligibleFamilyProgram: false,
          isElectric: true,
          isPlugInHybrid: false,
        },
        onboardSystems: {
          adas: {
            adaptiveCruiseControl: true,
            laneKeepingAssist: true,
            blindSpotDetection: true,
            automaticEmergencyBraking: true,
            trafficSignRecognition: true,
            automaticParking: true,
            _360Camera: true,
            headUpDisplay: true,
          },
          infotainment: {
            screenSize: 15.6,
            operatingSystem: "Propriétaire",
            usbPorts: 6,
            wifiHotspot: true,
            wirelessCharging: true,
            voiceControl: true,
            soundSystem: {
              brand: "Dynaudio",
              speakers: 12,
            },
          },
          comfortOptions: {
            climateControl: "automatic_tri_zone",
            heatedSeats: true,
            ventilatedSeats: true,
            massageSeats: true,
            heatedSteeringWheel: true,
            sunroof: "panoramic",
          },
          lighting: {
            headlightType: "matrix_led",
            adaptiveHeadlights: true,
            ambientLighting: true,
          },
        },
        additionalDetails: {
          capacities: {
            trunk: 470,
            maxPayload: 500,
          },
          certifications: {
            euroStandard: "Euro 6",
            safetyRating: "5 étoiles",
          },
        },
      },
      pricingInfo: {
        exwPrice: 37000,
        fobPrice: 39000,
        cifPrice: 42000,
        margin: 6500,
        tunisianFeesByRegime: {
          treEvPhev: {
            totalCostTND: 19000,
            showToClient: true,
          },
        },
      },
      isActive: true,
    },
  })

  // BYD Yuan Plus - Version Premium
  console.log("🚗 Création BYD Yuan Plus Premium...")
  const yuanPlusPremium = await prisma.vehicleVersion.upsert({
    where: {
      brand_model_version_year: {
        brand: "BYD",
        model: "Yuan Plus",
        version: "Premium",
        year: currentYear,
      },
    },
    update: {},
    create: {
      brand: "BYD",
      model: "Yuan Plus",
      year: currentYear,
      version: "Premium",
      description: "SUV compact électrique avec technologie Blade Battery, autonomie WLTP de 510 km",
      basePrice: 32000,
      currency: "USD",
      technicalInfo: {
        general: {
          brand: "BYD",
          model: "Yuan Plus",
          year: currentYear,
          weight: 1750,
          dimensions: {
            length: 4455,
            width: 1875,
            height: 1615,
            wheelbase: 2720,
          },
        },
        engine: {
          type: "electrique",
          power: 150,
          torque: 310,
          fuelConsumption: {
            electric: 14.2,
          },
          co2Emissions: 0,
        },
        transmission: {
          type: "Automatique",
          driveType: "2WD",
        },
        performance: {
          topSpeed: 160,
          acceleration0to100: 7.3,
        },
        body: {
          type: "SUV",
          doors: 5,
          seats: 5,
          availableColors: ["Blanc", "Noir", "Gris", "Bleu", "Rouge", "Vert"],
          interiorColor: "Noir",
        },
        electric: {
          batteryCapacity: 60.48,
          batteryType: "LFP (Lithium Fer Phosphate)",
          batteryVoltage: 400,
          range: {
            wltp: 510,
            combined: 490,
          },
          chargingTime: {
            slow: 7,
            rapid: 30,
          },
          chargingPower: {
            ac: 7,
            dc: 80,
          },
          chargingPort: "Type 2 (Mennekes)",
          motorPower: 150,
          motorTorque: 310,
          numberOfMotors: 1,
          regenerativeBraking: true,
        },
        eligibility: {
          eligibleFCR: true,
          eligibleFamilyProgram: false,
          isElectric: true,
          isPlugInHybrid: false,
        },
        onboardSystems: {
          infotainment: {
            screenSize: 12.8,
            operatingSystem: "Propriétaire",
            usbPorts: 4,
            wifiHotspot: true,
            wirelessCharging: true,
            soundSystem: {
              brand: "BYD",
              speakers: 6,
            },
          },
          comfortOptions: {
            climateControl: "automatic_single_zone",
            heatedSeats: false,
            ventilatedSeats: false,
            sunroof: "none",
          },
          lighting: {
            headlightType: "led",
            adaptiveHeadlights: false,
            ambientLighting: false,
          },
        },
        additionalDetails: {
          capacities: {
            trunk: 440,
            maxPayload: 450,
          },
          certifications: {
            euroStandard: "Euro 6",
            safetyRating: "5 étoiles",
          },
        },
      },
      pricingInfo: {
        exwPrice: 27000,
        fobPrice: 28500,
        cifPrice: 32000,
        margin: 5000,
        tunisianFeesByRegime: {
          treEvPhev: {
            totalCostTND: 14000,
            showToClient: true,
          },
        },
      },
      isActive: true,
    },
  })

  // BYD Seal - Version Premium
  console.log("🚗 Création BYD Seal Premium...")
  const sealPremium = await prisma.vehicleVersion.upsert({
    where: {
      brand_model_version_year: {
        brand: "BYD",
        model: "Seal",
        version: "Premium",
        year: currentYear,
      },
    },
    update: {},
    create: {
      brand: "BYD",
      model: "Seal",
      year: currentYear,
      version: "Premium",
      description: "Berline sportive électrique avec technologie Blade Battery, autonomie WLTP de 570 km",
      basePrice: 40000,
      currency: "USD",
      technicalInfo: {
        general: {
          brand: "BYD",
          model: "Seal",
          year: currentYear,
          weight: 1980,
          dimensions: {
            length: 4800,
            width: 1875,
            height: 1460,
            wheelbase: 2920,
          },
        },
        engine: {
          type: "electrique",
          power: 230,
          torque: 360,
          fuelConsumption: {
            electric: 13.8,
          },
          co2Emissions: 0,
        },
        transmission: {
          type: "Automatique",
          driveType: "RWD",
        },
        performance: {
          topSpeed: 180,
          acceleration0to100: 5.9,
        },
        body: {
          type: "Berline",
          doors: 4,
          seats: 5,
          availableColors: ["Blanc", "Noir", "Gris", "Bleu", "Rouge"],
          interiorColor: "Noir",
        },
        electric: {
          batteryCapacity: 82.5,
          batteryType: "LFP (Lithium Fer Phosphate)",
          batteryVoltage: 400,
          range: {
            wltp: 570,
            combined: 550,
          },
          chargingTime: {
            slow: 8,
            rapid: 30,
          },
          chargingPower: {
            ac: 7,
            dc: 110,
          },
          chargingPort: "Type 2 (Mennekes)",
          motorPower: 230,
          motorTorque: 360,
          numberOfMotors: 1,
          regenerativeBraking: true,
        },
        eligibility: {
          eligibleFCR: true,
          eligibleFamilyProgram: false,
          isElectric: true,
          isPlugInHybrid: false,
        },
        onboardSystems: {
          adas: {
            adaptiveCruiseControl: true,
            laneKeepingAssist: true,
            blindSpotDetection: true,
            automaticEmergencyBraking: true,
            trafficSignRecognition: true,
            automaticParking: false,
            _360Camera: true,
            headUpDisplay: false,
          },
          infotainment: {
            screenSize: 15.6,
            operatingSystem: "Propriétaire",
            usbPorts: 4,
            wifiHotspot: true,
            wirelessCharging: true,
            voiceControl: true,
            soundSystem: {
              brand: "BYD Premium",
              speakers: 10,
            },
          },
          comfortOptions: {
            climateControl: "automatic_dual_zone",
            heatedSeats: true,
            ventilatedSeats: true,
            sunroof: "panoramic",
          },
          lighting: {
            headlightType: "matrix_led",
            adaptiveHeadlights: true,
            ambientLighting: true,
          },
        },
        additionalDetails: {
          capacities: {
            trunk: 400,
            maxPayload: 450,
          },
          certifications: {
            euroStandard: "Euro 6",
            safetyRating: "5 étoiles",
          },
        },
      },
      pricingInfo: {
        exwPrice: 35000,
        fobPrice: 37000,
        cifPrice: 40000,
        margin: 6000,
        tunisianFeesByRegime: {
          treEvPhev: {
            totalCostTND: 18000,
            showToClient: true,
          },
        },
      },
      isActive: true,
    },
  })

  // BYD Atto 3 - Version Premium
  console.log("🚗 Création BYD Atto 3 Premium...")
  const atto3Premium = await prisma.vehicleVersion.upsert({
    where: {
      brand_model_version_year: {
        brand: "BYD",
        model: "Atto 3",
        version: "Premium",
        year: currentYear,
      },
    },
    update: {},
    create: {
      brand: "BYD",
      model: "Atto 3",
      year: currentYear,
      version: "Premium",
      description: "SUV compact électrique avec technologie Blade Battery, autonomie WLTP de 480 km",
      basePrice: 30000,
      currency: "USD",
      technicalInfo: {
        general: {
          brand: "BYD",
          model: "Atto 3",
          year: currentYear,
          weight: 1680,
          dimensions: {
            length: 4455,
            width: 1875,
            height: 1615,
            wheelbase: 2720,
          },
        },
        engine: {
          type: "electrique",
          power: 150,
          torque: 310,
          fuelConsumption: {
            electric: 14.5,
          },
          co2Emissions: 0,
        },
        transmission: {
          type: "Automatique",
          driveType: "2WD",
        },
        performance: {
          topSpeed: 160,
          acceleration0to100: 7.3,
        },
        body: {
          type: "SUV",
          doors: 5,
          seats: 5,
          availableColors: ["Blanc", "Noir", "Gris", "Bleu", "Rouge"],
          interiorColor: "Noir",
        },
        electric: {
          batteryCapacity: 60.48,
          batteryType: "LFP (Lithium Fer Phosphate)",
          batteryVoltage: 400,
          range: {
            wltp: 480,
            combined: 460,
          },
          chargingTime: {
            slow: 7,
            rapid: 30,
          },
          chargingPower: {
            ac: 7,
            dc: 80,
          },
          chargingPort: "Type 2 (Mennekes)",
          motorPower: 150,
          motorTorque: 310,
          numberOfMotors: 1,
          regenerativeBraking: true,
        },
        eligibility: {
          eligibleFCR: true,
          eligibleFamilyProgram: false,
          isElectric: true,
          isPlugInHybrid: false,
        },
        onboardSystems: {
          infotainment: {
            screenSize: 12.8,
            operatingSystem: "Propriétaire",
            usbPorts: 4,
            wifiHotspot: true,
            wirelessCharging: true,
            soundSystem: {
              brand: "BYD",
              speakers: 6,
            },
          },
          comfortOptions: {
            climateControl: "automatic_single_zone",
            heatedSeats: false,
            ventilatedSeats: false,
            sunroof: "none",
          },
          lighting: {
            headlightType: "led",
            adaptiveHeadlights: false,
            ambientLighting: false,
          },
        },
        additionalDetails: {
          capacities: {
            trunk: 440,
            maxPayload: 450,
          },
          certifications: {
            euroStandard: "Euro 6",
            safetyRating: "5 étoiles",
          },
        },
      },
      pricingInfo: {
        exwPrice: 25000,
        fobPrice: 26500,
        cifPrice: 30000,
        margin: 4500,
        tunisianFeesByRegime: {
          treEvPhev: {
            totalCostTND: 13000,
            showToClient: true,
          },
        },
      },
      isActive: true,
    },
  })

  // BYD Dolphin - Version Premium
  console.log("🚗 Création BYD Dolphin Premium...")
  const dolphinPremium = await prisma.vehicleVersion.upsert({
    where: {
      brand_model_version_year: {
        brand: "BYD",
        model: "Dolphin",
        version: "Premium",
        year: currentYear,
      },
    },
    update: {},
    create: {
      brand: "BYD",
      model: "Dolphin",
      year: currentYear,
      version: "Premium",
      description: "Compacte électrique avec technologie Blade Battery, autonomie WLTP de 405 km",
      basePrice: 25000,
      currency: "USD",
      technicalInfo: {
        general: {
          brand: "BYD",
          model: "Dolphin",
          year: currentYear,
          weight: 1420,
          dimensions: {
            length: 4290,
            width: 1770,
            height: 1570,
            wheelbase: 2700,
          },
        },
        engine: {
          type: "electrique",
          power: 70,
          torque: 180,
          fuelConsumption: {
            electric: 11.2,
          },
          co2Emissions: 0,
        },
        transmission: {
          type: "Automatique",
          driveType: "2WD",
        },
        performance: {
          topSpeed: 150,
          acceleration0to100: 10.9,
        },
        body: {
          type: "Compacte",
          doors: 5,
          seats: 5,
          availableColors: ["Blanc", "Noir", "Gris", "Bleu", "Rouge", "Vert", "Jaune"],
          interiorColor: "Noir",
        },
        electric: {
          batteryCapacity: 44.9,
          batteryType: "LFP (Lithium Fer Phosphate)",
          batteryVoltage: 400,
          range: {
            wltp: 405,
            combined: 390,
          },
          chargingTime: {
            slow: 6,
            rapid: 30,
          },
          chargingPower: {
            ac: 7,
            dc: 60,
          },
          chargingPort: "Type 2 (Mennekes)",
          motorPower: 70,
          motorTorque: 180,
          numberOfMotors: 1,
          regenerativeBraking: true,
        },
        eligibility: {
          eligibleFCR: true,
          eligibleFamilyProgram: false,
          isElectric: true,
          isPlugInHybrid: false,
        },
        onboardSystems: {
          infotainment: {
            screenSize: 12.8,
            operatingSystem: "Propriétaire",
            usbPorts: 4,
            wifiHotspot: true,
            wirelessCharging: false,
            soundSystem: {
              brand: "BYD",
              speakers: 6,
            },
          },
          comfortOptions: {
            climateControl: "automatic_single_zone",
            heatedSeats: false,
            ventilatedSeats: false,
            sunroof: "none",
          },
          lighting: {
            headlightType: "led",
            adaptiveHeadlights: false,
            ambientLighting: false,
          },
        },
        additionalDetails: {
          capacities: {
            trunk: 345,
            maxPayload: 350,
          },
          certifications: {
            euroStandard: "Euro 6",
            safetyRating: "5 étoiles",
          },
        },
      },
      pricingInfo: {
        exwPrice: 21000,
        fobPrice: 22000,
        cifPrice: 25000,
        margin: 4000,
        tunisianFeesByRegime: {
          treEvPhev: {
            totalCostTND: 11000,
            showToClient: true,
          },
        },
      },
      isActive: true,
    },
  })

  console.log("✅ Seed des versions BYD terminé avec succès!")
  console.log(`   - BYD Song Plus Premium (${songPlusPremium.id})`)
  console.log(`   - BYD Song Plus Sport (${songPlusSport.id})`)
  console.log(`   - BYD Tang DM-i (${tangDMi.id})`)
  console.log(`   - BYD Tang Premium (${tangPremium.id})`)
  console.log(`   - BYD Qin Plus Premium (${qinPlusPremium.id})`)
  console.log(`   - BYD Qin Plus PHEV (${qinPlusPHEV.id})`)
  console.log(`   - BYD Han Premium (${hanPremium.id})`)
  console.log(`   - BYD Yuan Plus Premium (${yuanPlusPremium.id})`)
  console.log(`   - BYD Seal Premium (${sealPremium.id})`)
  console.log(`   - BYD Atto 3 Premium (${atto3Premium.id})`)
  console.log(`   - BYD Dolphin Premium (${dolphinPremium.id})`)
}

main()
  .catch((e) => {
    console.error("❌ Erreur lors du seed:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

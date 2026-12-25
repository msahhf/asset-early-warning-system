const Device = require("../models/Device");
const SensorLog = require("../models/SensorLog");
const Alert = require("../models/Alert");
const ThresholdConfig = require("../models/ThresholdConfig");
const SiteConfig = require("../models/SiteConfig");
const RedisService = require("./redisService");
const NotificationService = require("./notificationService");
const logger = require("../utils/logger");
const { getNodePosition, hasValidCoordinates, getDisplayCoordinates } = require("../config/nodePositions");
const { resolveNodeLocation } = require("../utils/nodeLocation");
const anomalyModel = require("./anomalyModel");
const { emitAdmin, emitPublicFire } = require("../socket/broadcast");

class FusionEngine {
  constructor() {
    // Per-device buffer of the latest N readings: { [deviceId]: [ { timestamp, tempC, humidityPct, smokeRaw, seqNo } ] }
    this.deviceWindows = new Map();
    // Active node warning state and timestamp: { [deviceId]: { timestamp, zoneId, flags } }
    this.activeNodeWarnings = new Map();
    // Last FIRE alert timestamp per zone: { [zoneId]: timestamp }
    this.zoneCooldowns = new Map();
    // Active open fire alerts: { [zoneId]: alertDoc }
    this.activeZoneFireAlerts = new Map();
  }

  /**
   * Clears warning state before scenario tests.
   * If an optional deviceIds list is provided, clears warnings only for those nodes;
   * otherwise clears all active warnings.
   * @param {string[] | undefined} deviceIds
   */
  clearNodeWarnings(deviceIds) {
    if (deviceIds && deviceIds.length > 0) {
      deviceIds.forEach((id) => this.activeNodeWarnings.delete(String(id)));
      logger.info(`[FusionEngine] Warning state temizlendi: [${deviceIds.join(", ")}]`);
    } else {
      const count = this.activeNodeWarnings.size;
      this.activeNodeWarnings.clear();
      logger.info(`[FusionEngine] All warning states cleared (${count} records).`);
    }
  }

  /**
   * Restore state after restart (rehydration):
   * In-memory Maps are cleared, but resolved:false alert records remain in MongoDB.
   * If these records are not restored, the dashboard continues to show
   * "FIRE" even when engine memory is empty (getNodesOverview reads from the DB).
   * - The NEWEST open alert for each zone is loaded into activeZoneFireAlerts.
   * - zoneCooldowns is restored from the alert's createdAt time so
   *   an alert is not resolved prematurely while cooldown is still active, and
   *   the normal resolution flow resumes when cooldown ends.
   * Fail-fast: errors are not swallowed; they are thrown to the caller. server.js start()
   * runs it before listen, so if rehydration fails,
   * the server never starts accepting requests (startup error -> process.exit(1)).
   */
  async rehydrateOnStartup() {
    const openAlerts = await Alert.find({ resolved: false }).sort({ createdAt: -1 });
    const seenZones = new Set();
    let rehydrated = 0;

    for (const alert of openAlerts) {
      if (!alert.zoneId || seenZones.has(alert.zoneId)) continue; // newest record per zone
      seenZones.add(alert.zoneId);
      this.activeZoneFireAlerts.set(alert.zoneId, alert);
      if (alert.severity === "fire") {
        // Matches the semantics at L153: cooldown is measured from when the alert opened
        this.zoneCooldowns.set(alert.zoneId, new Date(alert.createdAt).getTime());
      }
      rehydrated++;
      logger.info(
        `[FusionEngine] Rehydrate: zone=${alert.zoneId} alert=${alert.alertId} severity=${alert.severity}`
      );
    }

    if (rehydrated > 0) {
      logger.info(`[FusionEngine] Restored ${rehydrated} open alerts after restart.`);
    }
  }

  /**
   * Updates the device moving window and stores recent readings
   */
  _updateDeviceBuffer(deviceId, sample, maxSamples = 10) {
    if (!this.deviceWindows.has(deviceId)) {
      this.deviceWindows.set(deviceId, []);
    }
    const buffer = this.deviceWindows.get(deviceId);
    buffer.push(sample);
    if (buffer.length > maxSamples) {
      buffer.shift();
    }
    return buffer;
  }

  /**
   * Node-level fusion analysis:
   * 1. Moving average smoke
   * 2. Heat rise rate (Delta T / Delta t)
   * 3. Sudden humidity drop
   */
  _analyzeNodeFusion(buffer, config, wasWarning = false) {
    const n = buffer.length;
    if (n === 0) {
      return {
        movingAvgSmoke: 0,
        smokeFlag: false,
        heatRateFlag: false,
        humidityDropFlag: false,
        isWarning: false,
      };
    }

    // 1. Moving average smoke (last movingAverageSize samples)
    const windowSize = Math.max(1, Math.min(n, config.movingAverageSize || 3));
    const recentSamples = buffer.slice(-windowSize);
    const sumSmoke = recentSamples.reduce((acc, s) => acc + s.smokeRaw, 0);
    const movingAvgSmoke = Math.round(sumSmoke / windowSize);

    // Smoke flag: current filtered sample OR moving average crossing the node's
    // threshold. The node firmware already averages 200 ADC samples + EMA, so a
    // single filtered sample at/above threshold is a real warning; waiting for
    // heat/humidity changes or extra samples caused the 4-10 s UI/buzzer mismatch.
    // 10% hysteresis on release matches the node firmware's ALARM_HYST_PCT.
    const smokeThreshold = Number(config.smokeThreshold) || 1500;
    const releaseThreshold = Math.round(smokeThreshold * 0.9);
    const latestSample = buffer[n - 1];
    const latestSmoke = Number.isFinite(latestSample?.smokeRaw) ? latestSample.smokeRaw : 0;
    const effectiveThreshold = wasWarning ? releaseThreshold : smokeThreshold;
    const smokeFlag = latestSmoke > effectiveThreshold || movingAvgSmoke > effectiveThreshold;

    // 2. Heat rise rate (Delta T / Delta t - °C / second) over valid temp samples in active window
    let heatRateFlag = false;
    let heatRateVal = 0;
    const validTempSamples = recentSamples.filter((s) => s.tempC !== null && s.tempC !== undefined);
    if (validTempSamples.length >= 2) {
      const oldest = validTempSamples[0];
      const newest = validTempSamples[validTempSamples.length - 1];
      const deltaTSeconds = (newest.timestamp - oldest.timestamp) / 1000;
      if (deltaTSeconds > 0) {
        const deltaTemp = newest.tempC - oldest.tempC;
        heatRateVal = deltaTemp / deltaTSeconds;
        if (heatRateVal >= config.heatRateThresholdCPerSec) {
          heatRateFlag = true;
        }
      }
    }

    // 3. Sudden humidity drop (% Delta H) over valid humidity samples in active window
    let humidityDropFlag = false;
    const validHumSamples = recentSamples.filter((s) => s.humidityPct !== null && s.humidityPct !== undefined);
    if (validHumSamples.length >= 2) {
      const oldest = validHumSamples[0];
      const newest = validHumSamples[validHumSamples.length - 1];
      const deltaHum = oldest.humidityPct - newest.humidityPct;
      if (deltaHum >= config.humidityDropThresholdPct) {
        humidityDropFlag = true;
      }
    }

    // Sensor-degraded mode: true when no valid DHT samples exist, or >=2 window samples have <2 valid temp & hum
    const sensorDegraded =
      (validTempSamples.length === 0 && validHumSamples.length === 0) ||
      (recentSamples.length >= 2 && validTempSamples.length < 2 && validHumSamples.length < 2);
    // Independent high-smoke override (1.5x threshold) even if heat/humidity haven't shifted yet
    const highSmokeOverride = movingAvgSmoke >= Math.round(config.smokeThreshold * 1.5);

    // Node-level WARNING rule: the node's own threshold crossing is sufficient.
    // This keeps the local LED/buzzer decision and the backend/UI warning in sync.
    const isWarning = smokeFlag;

    return {
      movingAvgSmoke,
      smokeFlag,
      heatRateFlag,
      humidityDropFlag,
      heatRateVal,
      sensorDegraded,
      highSmokeOverride,
      isWarning,
    };
  }

  /**
   * Zone-level consensus analysis:
   * Checks warning states within windowSeconds for nodes with the same zoneId.
   * FIRE requires at least minNodesForFire nodes in the same zone to be in WARNING.
   */
  async _evaluateZoneConsensus(zoneId, config, io) {
    const now = Date.now();
    const windowMs = (config.windowSeconds || 45) * 1000;

    // Find valid warnings in the zone and time window
    const triggeringDeviceIds = [];
    for (const [dId, warningData] of this.activeNodeWarnings.entries()) {
      if (warningData.zoneId === zoneId && now - warningData.timestamp <= windowMs) {
        triggeringDeviceIds.push(dId);
      } else if (now - warningData.timestamp > windowMs) {
        // Clear expired warnings
        this.activeNodeWarnings.delete(dId);
      }
    }

    const minNodes = config.minNodesForFire || 2;
    const cooldownMs = (config.cooldownSeconds || 180) * 1000;
    const lastFireTime = this.zoneCooldowns.get(zoneId) || 0;
    const isInCooldown = now - lastFireTime < cooldownMs;

    logger.debug(
      `[Consensus] Zone: ${zoneId}, Active warnings: ${triggeringDeviceIds.length}/${minNodes} (required), Cooldown: ${isInCooldown}`
    );

    // CONSENSUS: if at least minNodes nodes issue WARNING -> FIRE
    if (triggeringDeviceIds.length >= minNodes) {
      if (!isInCooldown) {
        // Trigger a new FIRE alert!
        this.zoneCooldowns.set(zoneId, now);

        // Calculate the zone center coordinates from nodePositions
        const zoneDevices = await Device.find({ zoneId }).populate("owner contacts", "fcmToken");
        const locatedDevices = zoneDevices
          .map((device) => getDisplayCoordinates(device))
          .filter((coordinates) => hasValidCoordinates(coordinates));
        let coordinates = null;
        if (locatedDevices.length > 0) {
          coordinates = {
            lat: locatedDevices.reduce((acc, item) => acc + item.lat, 0) / locatedDevices.length,
            lng: locatedDevices.reduce((acc, item) => acc + item.lng, 0) / locatedDevices.length,
          };
        }

        const alertMessage = `🚨 FIRE ALERT! Fire confirmed in ${zoneId.toUpperCase()} by consensus from ${triggeringDeviceIds.length} nodes!`;

        // Before opening a new alert, close older open (resolved:false) alerts in the same zone
        // to prevent orphaned records from remaining open in nodes-overview after
        // restart/rehydration.
        await Alert.updateMany(
          { zoneId, resolved: false },
          { $set: { resolved: true, resolvedAt: new Date() } }
        );

        // Collect unique FCM tokens for owners/contacts in the zone
        const fcmTokens = new Set();
        const notifiedUserIds = new Set();
        for (const dev of zoneDevices) {
          if (dev.owner?.fcmToken) {
            fcmTokens.add(dev.owner.fcmToken);
            if (dev.owner._id) notifiedUserIds.add(dev.owner._id);
          }
          for (const contact of dev.contacts || []) {
            if (contact?.fcmToken) {
              fcmTokens.add(contact.fcmToken);
              if (contact._id) notifiedUserIds.add(contact._id);
            }
          }
        }

        let notificationStatus = "skipped";
        if (fcmTokens.size > 0) {
          const results = await Promise.all(
            Array.from(fcmTokens).map((token) =>
              NotificationService.sendPushNotification(token, "ASSET FIRE ALERT", alertMessage, {
                zoneId,
                severity: "fire",
              })
            )
          );
          const sentCount = results.filter((r) => r && r.sent).length;
          const failCount = results.filter((r) => r && !r.sent && !r.skipped).length;
          if (sentCount > 0 && failCount === 0) {
            notificationStatus = "sent";
          } else if (sentCount > 0 && failCount > 0) {
            notificationStatus = "partial";
            logger.warn(`⚠️ FCM partial delivery for ${zoneId}: ${sentCount} sent, ${failCount} failed.`);
          } else if (results.every((r) => r && r.skipped)) {
            notificationStatus = "skipped";
          } else {
            notificationStatus = "failed";
          }
        }

        const primaryDevice = zoneDevices.find((d) => triggeringDeviceIds.includes(d.deviceId));
        const alertDoc = await Alert.create({
          zoneId,
          device: primaryDevice?._id,
          severity: "fire",
          type: "fire",
          message: alertMessage,
          triggeringDeviceIds,
          notifiedUsers: Array.from(notifiedUserIds),
          coordinates,
          notificationStatus,
          resolved: false,
        });

        this.activeZoneFireAlerts.set(zoneId, alertDoc);

        // Set the relevant devices' status to "fire"
        await Device.updateMany(
          { deviceId: { $in: triggeringDeviceIds } },
          { status: "fire", hasActiveAlert: true }
        );

        // Socket.io: alert:fire broadcast (triggers the drone simulation and red alert)
        if (io) {
          const payload = {
            alertId: alertDoc.alertId,
            zoneId,
            severity: "fire",
            message: alertMessage,
            triggeringDeviceIds,
            coordinates,
            timestamp: alertDoc.createdAt || new Date(),
            cooldownSeconds: config.cooldownSeconds,
          };
          // Protected events go only to the admin room; only the summary goes to the public room.
          emitAdmin(io, "alert:fire", payload);
          const fireAlertCount = await Alert.countDocuments({ resolved: false, severity: "fire" });
          emitPublicFire(io, { fireActive: fireAlertCount > 0, fireAlertZoneCount: fireAlertCount });
          logger.warn(`🔥 CONSENSUS FIRE ALERT BROADCAST: ${zoneId} (${triggeringDeviceIds.join(", ")})`);
        }

        return { status: "fire", alert: alertDoc };
      } else {
        logger.info(`⏳ Cooldown is active (${zoneId}); no new alert was created.`);
        return { status: "fire_cooldown" };
      }
    } else {
      // Fire conditions are no longer met, or the fire has ended/returned to normal
      const activeAlert = this.activeZoneFireAlerts.get(zoneId);
      if (activeAlert) {
        // Consensus dropped -> return to normal immediately. Cooldown still
        // prevents a new fire alert from opening; it must not prolong an old one.
        const resolvedAt = new Date();
        activeAlert.resolved = true;
        activeAlert.resolvedAt = resolvedAt;
        await activeAlert.save();

        // Close all other open (resolved:false) records in the same zone as well:
        // if multiple alerts are open (e.g. duplicate triggers or old orphaned
        // records), none should remain open in the nodes-overview response.
        await Alert.updateMany(
          { zoneId, resolved: false },
          { $set: { resolved: true, resolvedAt } }
        );

        this.activeZoneFireAlerts.delete(zoneId);

        await Device.updateMany(
          { zoneId, deviceId: { $nin: triggeringDeviceIds } },
          { status: "online", hasActiveAlert: false }
        );
        if (triggeringDeviceIds.length > 0) {
          await Device.updateMany(
            { zoneId, deviceId: { $in: triggeringDeviceIds } },
            { status: "warning", hasActiveAlert: false }
          );
        }

        if (io) {
          emitAdmin(io, "alert:resolved", {
            alertId: activeAlert.alertId,
            zoneId,
            message: `✅ Hazard cleared in ${zoneId.toUpperCase()}; status returned to normal.`,
            resolvedAt,
          });
          // Current active fire count after resolution; important for multi-zone alerts
          // so the summary updates correctly (same semantics as /api/public/status).
          const fireAlertCount = await Alert.countDocuments({ resolved: false, severity: "fire" });
          emitPublicFire(io, { fireActive: fireAlertCount > 0, fireAlertZoneCount: fireAlertCount });
        }
        logger.info(`✅ Fire alert resolved: ${zoneId}`);
      }
      return { status: triggeringDeviceIds.length > 0 ? "warning" : "normal" };
    }
  }

  /**
   * Main data processing entry point (packet received from hub or bridge)
   * @param {object} packetData
   * @param {import('socket.io').Server | null} io
   */
  async processPacket(packetData, io) {
    const {
      deviceId,
      tempC,
      humidityPct,
      smokeRaw,
      bootCounter = null,
      seqNo = 0,
      batteryPct = 100,
      rssi = null,
      source = "hardware",
    } = packetData;

    const numTemp = tempC === null || tempC === undefined ? null : Number(tempC);
    const numHum = humidityPct === null || humidityPct === undefined ? null : Number(humidityPct);
    const numSmoke = Number(smokeRaw);
    const numSeq = Number(seqNo);
    const numBoot = bootCounter !== null && bootCounter !== undefined ? Number(bootCounter) : null;
    const numBat = Number(batteryPct);
    const numRssi = rssi !== null && rssi !== undefined ? Number(rssi) : null;

    if (
      !deviceId ||
      (numTemp !== null && (!Number.isFinite(numTemp) || numTemp < -50 || numTemp > 150)) ||
      (numHum !== null && (!Number.isFinite(numHum) || numHum < 0 || numHum > 100)) ||
      !Number.isFinite(numSmoke) ||
      numSmoke < 0 ||
      numSmoke > 4095 ||
      (numBoot !== null && (!Number.isInteger(numBoot) || numBoot < 0)) ||
      !Number.isFinite(numSeq) ||
      numSeq < 0 ||
      !Number.isFinite(numBat) ||
      numBat < 0 ||
      numBat > 100
    ) {
      const err = new Error("Invalid sensor packet values (out of range or NaN).");
      err.statusCode = 400;
      throw err;
    }

    const timestamp = new Date();
    const config = await ThresholdConfig.getActiveConfig();
    const devIdStr = String(deviceId);

    // Resolve the smoke threshold for this specific node. Nodes are delivered
    // with different MQ-2 clean-air baselines, so a per-node override wins and
    // anything without an override falls back to the shared smokeThreshold.
    const perNodeThresholds = config.nodeSmokeThresholds || {};
    const nodeThreshold = perNodeThresholds[devIdStr];
    let evalConfig = config;
    if (Number.isInteger(nodeThreshold) && nodeThreshold >= 1 && nodeThreshold <= 4095) {
      evalConfig =
        typeof config.toObject === "function"
          ? { ...config.toObject(), smokeThreshold: nodeThreshold }
          : { ...config, smokeThreshold: nodeThreshold };
    }

    // 1. Atomic device lookup / self-registration / monotonic (bootCounter, seqNo) claim
    let device = null;
    let prevBoot = 0;
    let prevSeq = 0;
    let isNewDevice = false;

    if (source === "hardware" && numSeq > 0) {
      const effectiveBoot = numBoot !== null ? numBoot : 0;
      // Single-document atomic compare-and-advance prevents concurrent replay races
      const atomicFilter = {
        deviceId: devIdStr,
        $or: [
          { lastBootCounter: { $exists: false } },
          { lastBootCounter: null },
          { lastBootCounter: { $lt: effectiveBoot } },
          { lastBootCounter: effectiveBoot, lastSeq: { $lt: numSeq } },
        ],
      };
      const atomicUpdate = {
        $set: {
          lastBootCounter: effectiveBoot,
          lastSeq: numSeq,
          isOnline: true,
          batteryPct: numBat,
          batteryLevel: numBat,
          lastSeen: timestamp,
          lastHeartbeat: timestamp,
        },
        $inc: { totalPacketsReceived: 1 },
      };

      const prevDoc = await Device.findOneAndUpdate(atomicFilter, atomicUpdate, { returnDocument: "before" });
      if (prevDoc) {
        device = prevDoc;
        prevBoot = prevDoc.lastBootCounter || 0;
        prevSeq = prevDoc.lastSeq || 0;
      } else {
        const existing = await Device.findOne({ deviceId: devIdStr });
        if (existing) {
          const isDup = (existing.lastBootCounter || 0) === effectiveBoot && existing.lastSeq === numSeq;
          return {
            success: true,
            stale: true,
            duplicate: isDup,
            deviceId: devIdStr,
            nodeStatus: existing.status,
          };
        }

        // Device does not exist yet: create it (handle concurrent 11000 create race)
        const pos = getNodePosition(devIdStr);
        try {
          device = await Device.create({
            deviceId: devIdStr,
            name: pos.name,
            zoneId: pos.zoneId,
            coordinates: { lat: pos.lat, lng: pos.lng },
            coordinatesVerified: hasValidCoordinates(pos),
            isOnline: true,
            status: "online",
            batteryPct: numBat,
            batteryLevel: numBat,
            lastSeen: timestamp,
            lastHeartbeat: timestamp,
            lastBootCounter: effectiveBoot,
            lastSeq: numSeq,
            totalPacketsReceived: 1,
            totalPacketsLost: 0,
          });
          isNewDevice = true;
        } catch (err) {
          if (err && err.code === 11000) {
            const retryPrev = await Device.findOneAndUpdate(atomicFilter, atomicUpdate, { returnDocument: "before" });
            if (!retryPrev) {
              const raced = await Device.findOne({ deviceId: devIdStr });
              return {
                success: true,
                stale: true,
                duplicate: true,
                deviceId: devIdStr,
                nodeStatus: raced?.status || "online",
              };
            }
            device = retryPrev;
            prevBoot = retryPrev.lastBootCounter || 0;
            prevSeq = retryPrev.lastSeq || 0;
          } else {
            throw err;
          }
        }
      }
    } else {
      // Non-hardware (sim / mock) or seq=0 path
      device = await Device.findOne({ deviceId: devIdStr });
      if (!device) {
        const pos = getNodePosition(devIdStr);
        device = await Device.create({
          deviceId: devIdStr,
          name: pos.name,
          zoneId: pos.zoneId,
          coordinates: { lat: pos.lat, lng: pos.lng },
          coordinatesVerified: hasValidCoordinates(pos),
          isOnline: true,
          status: "online",
          batteryPct: numBat,
          batteryLevel: numBat,
          lastSeen: timestamp,
          lastHeartbeat: timestamp,
          lastBootCounter: numBoot || 0,
          lastSeq: numSeq,
          totalPacketsReceived: 1,
          totalPacketsLost: 0,
        });
        isNewDevice = true;
      } else {
        prevBoot = device.lastBootCounter || 0;
        prevSeq = device.lastSeq || 0;
      }
    }

    // Packet loss calculation (only within same bootCounter)
    let packetsLostIncrement = 0;
    const sameBoot = numBoot === null || prevBoot === (numBoot || 0);
    if (!isNewDevice && sameBoot && prevSeq > 0 && numSeq > prevSeq + 1) {
      packetsLostIncrement = numSeq - prevSeq - 1;
    }

    // 2. Update the moving window and run node fusion analysis
    const buffer = this._updateDeviceBuffer(String(deviceId), {
      timestamp: timestamp.getTime(),
      tempC: numTemp,
      humidityPct: numHum,
      smokeRaw: numSmoke,
      seqNo: numSeq,
    });

    const wasWarning = this.activeNodeWarnings.has(String(deviceId));
    const fusion = this._analyzeNodeFusion(buffer, evalConfig, wasWarning);

    // 3. Update node status
    let nodeStatus = "online";
    if (fusion.isWarning) {
      nodeStatus = "warning";
      this.activeNodeWarnings.set(String(deviceId), {
        timestamp: timestamp.getTime(),
        zoneId: device.zoneId,
        flags: {
          smokeFlag: fusion.smokeFlag,
          heatRateFlag: fusion.heatRateFlag,
          humidityDropFlag: fusion.humidityDropFlag,
        },
      });

      // Socket.io: node:warning broadcast
      if (io) {
        emitAdmin(io, "node:warning", {
          deviceId: String(deviceId),
          zoneId: device.zoneId,
          tempC,
          humidityPct,
          smokeRaw,
          movingAvgSmoke: fusion.movingAvgSmoke,
          flags: {
            smokeFlag: fusion.smokeFlag,
            heatRateFlag: fusion.heatRateFlag,
            humidityDropFlag: fusion.humidityDropFlag,
            sensorDegraded: fusion.sensorDegraded,
          },
          timestamp,
          source,
        });
      }
    // Persist a warning event on transition (hardware only; UI demos never persist).
      if (!wasWarning && source !== "sim" && Alert.db && Alert.db.readyState === 1) {
        try {
          await Alert.create({
            zoneId: device.zoneId,
            severity: "warning",
            type: "gas_warning",
            triggeringDeviceIds: [String(deviceId)],
            coordinates: { lat: null, lng: null },
            message: `Uyarı: Node #${String(deviceId)} eşik aşıldı (ortalama duman ${fusion.movingAvgSmoke}).`,
            notificationStatus: "skipped",
            resolved: false,
          });
        } catch (e) {
          logger.warn(`[FusionEngine] warning persist failed: ${e.message}`);
        }
      }
    } else {
      this.activeNodeWarnings.delete(String(deviceId));
      if (wasWarning && source !== "sim" && Alert.db && Alert.db.readyState === 1) {
        try {
          await Alert.updateMany(
            { severity: "warning", resolved: false, triggeringDeviceIds: String(deviceId) },
            { resolved: true, resolvedAt: new Date() }
          );
          if (io) {
            emitAdmin(io, "node:warning-cleared", {
              deviceId: String(deviceId),
              zoneId: device.zoneId,
              timestamp: new Date().toISOString(),
            });
          }
        } catch (e) {
          logger.warn(`[FusionEngine] warning resolve failed: ${e.message}`);
        }
      }
    }

    // 4. Zone-level consensus check
    const consensusResult = await this._evaluateZoneConsensus(device.zoneId, config, io);
    if (consensusResult.status === "fire" || consensusResult.status === "fire_cooldown") {
      nodeStatus = "fire";
    }

    // 5. Update status, RSSI, sensorDegraded & packet loss without overwriting newer atomic lastBootCounter/lastSeq
    const wasOffline = !isNewDevice && device.isOnline === false;
    if (!isNewDevice) {
      if (source === "hardware" && numSeq > 0) {
        const setFields = {
          status: nodeStatus,
          sensorDegraded: Boolean(fusion.sensorDegraded),
        };
        if (Number.isFinite(numRssi)) setFields.lastRssi = numRssi;
        await Device.updateOne(
          { _id: device._id },
          {
            $set: setFields,
            $inc: { totalPacketsLost: packetsLostIncrement },
          }
        );
      } else {
        device.isOnline = true;
        device.status = nodeStatus;
        device.sensorDegraded = Boolean(fusion.sensorDegraded);
        if (Number.isFinite(numRssi)) device.lastRssi = numRssi;
        device.batteryPct = numBat;
        device.batteryLevel = numBat;
        device.lastSeen = timestamp;
        device.lastHeartbeat = timestamp;
        if (numBoot !== null) device.lastBootCounter = numBoot;
        device.lastSeq = numSeq;
        device.totalPacketsReceived = (device.totalPacketsReceived || 0) + 1;
        device.totalPacketsLost = (device.totalPacketsLost || 0) + packetsLostIncrement;
        await device.save();
      }
    } else {
      const initUpdate = {
        status: nodeStatus,
        sensorDegraded: Boolean(fusion.sensorDegraded),
      };
      if (Number.isFinite(numRssi)) initUpdate.lastRssi = numRssi;
      await Device.updateOne({ _id: device._id }, { $set: initUpdate });
    }

    if (wasOffline && io) {
      emitAdmin(io, "node:online", {
        deviceId: device.deviceId,
        name: device.name,
        lastSeen: timestamp,
        lastRssi: Number.isFinite(numRssi) ? numRssi : device.lastRssi,
        message: "Node is online again.",
      });
    }

    await RedisService.updateDeviceStatus(String(deviceId), {
      status: nodeStatus,
      tempC: numTemp,
      humidityPct: numHum,
      smokeRaw: numSmoke,
      batteryPct: numBat,
    });

    // 6. Create SensorLog with a location snapshot for this reading. The node
    // has no GPS; resolveNodeLocation uses the PC-updated hub base + current
    // RSSI/bearing (or a verified manual placement) and stores the result so
    // moving a node later does not rewrite old readings.
    const gasStatus = nodeStatus === "fire" ? "fire" : (nodeStatus === "warning" ? "warning" : "safe");
    const site = await SiteConfig.getActiveConfig();
    const locationDevice =
      device && typeof device.toObject === "function" ? device.toObject() : device;
    const location = resolveNodeLocation(
      { ...locationDevice, deviceId: locationDevice?.deviceId || String(deviceId) },
      site,
      Number.isFinite(numRssi) ? numRssi : null
    );
    const log = await SensorLog.create({
      device: device._id,
      deviceId: String(deviceId),
      zoneId: device.zoneId || null,
      coordinates: location.coordinates,
      coordinateSource: location.coordinateSource,
      batteryPct: Number.isFinite(numBat) ? numBat : null,
      rssi: Number.isFinite(numRssi) ? numRssi : null,
      tempC: numTemp,
      temperature: numTemp,
      humidityPct: numHum,
      humidity: numHum,
      smokeRaw: numSmoke,
      mq2Value: numSmoke,
      movingAvgSmoke: fusion.movingAvgSmoke,
      smokeFlag: fusion.smokeFlag,
      heatRateFlag: fusion.heatRateFlag,
      humidityDropFlag: fusion.humidityDropFlag,
      rawSeqNo: numSeq,
      gasStatus,
      source,
      timestamp,
    });

    // Advisory only: deterministic sensor fusion remains the sole source for
    // warning/fire decisions. A model/data issue never stops telemetry ingest.
    let aiAnalysis = null;
    try {
      aiAnalysis = await anomalyModel.scoreReading(devIdStr, {
        smokeRaw: numSmoke,
        tempC: numTemp,
        humidityPct: numHum,
      }, timestamp);
      log.aiAnalysis = aiAnalysis;
      if (typeof log.save === "function") await log.save();
    } catch (error) {
      logger.warn(`[AnomalyModel] Score unavailable for node ${devIdStr}: ${error.message}`);
    }

    // 7. Socket.io: sensor:update (feeds all dashboard charts and indicators)
    if (io) {
      emitAdmin(io, "sensor:update", {
        deviceId: String(deviceId),
        name: device.name,
        zoneId: device.zoneId,
        coordinates: location.coordinates,
        coordinateSource: location.coordinateSource,
        coordinatesDerived: location.coordinatesDerived,
        estimatedDistanceM: location.estimatedDistanceM,
        tempC,
        humidityPct,
        smokeRaw,
        movingAvgSmoke: fusion.movingAvgSmoke,
        flags: {
          smokeFlag: fusion.smokeFlag,
          heatRateFlag: fusion.heatRateFlag,
          humidityDropFlag: fusion.humidityDropFlag,
          sensorDegraded: fusion.sensorDegraded,
        },
        status: nodeStatus,
        batteryPct: numBat,
        rssi: Number.isFinite(numRssi) ? numRssi : null,
        bootCounter: numBoot,
        seqNo: numSeq,
        packetsLost: (device.totalPacketsLost || 0) + packetsLostIncrement,
        sensorDegraded: fusion.sensorDegraded,
        source,
        aiAnalysis,
        timestamp,
      });
    }

    return {
      success: true,
      deviceId: String(deviceId),
      nodeStatus,
      fusion,
      consensusResult,
      logId: log._id,
    };
  }

  /**
   * Marks devices that have not reported within offlineThresholdMs as offline
   * and clears stale warnings from memory.
   */
  async checkOfflineNodes(io, offlineThresholdMs = 5000) {
    const cutoff = new Date(Date.now() - offlineThresholdMs);
    const staleDevices = await Device.find({
      isOnline: true,
      lastSeen: { $lt: cutoff },
    });

    for (const dev of staleDevices) {
      dev.isOnline = false;
      dev.status = "offline";
      await dev.save();
      this.activeNodeWarnings.delete(String(dev.deviceId));

      if (io) {
        emitAdmin(io, "node:offline", {
          deviceId: dev.deviceId,
          name: dev.name,
          lastSeen: dev.lastSeen,
          lastRssi: dev.lastRssi,
          offlineSince: dev.offlineSince,
          message: "Node went offline.",
        });
        emitAdmin(io, "device_status", {
          deviceId: dev.deviceId,
          isOnline: false,
          status: "offline",
          lastSeen: dev.lastSeen,
          batteryPct: dev.batteryPct,
        });
      }
      logger.warn(`📴 Node #${dev.deviceId} marked offline (lastSeen=${dev.lastSeen?.toISOString()})`);
    }

    return staleDevices.length;
  }
}

// Singleton instance
const instance = new FusionEngine();
module.exports = instance;
